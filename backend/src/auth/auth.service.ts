import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomInt, timingSafeEqual } from 'crypto';
import { AppLogger } from '../common/logger/app-logger.service';
import { normalizeEthiopianPhone } from '../common/utils/phone.util';
import { PrismaService } from '../prisma/prisma.service';
import { SMS_PROVIDER, SmsProvider } from '../sms/sms-provider.interface';
import { toOwnUserDto, UserSummaryDto } from '../users/user-presenter';

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  user: UserSummaryDto;
  isNewUser: boolean;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly logger: AppLogger,
    @Inject(SMS_PROVIDER) private readonly smsProvider: SmsProvider,
  ) {}

  async requestOtp(rawPhone: string): Promise<{ message: string; expiresInSeconds: number }> {
    const phone = normalizeEthiopianPhone(rawPhone);
    const rateLimit = Number(this.config.get<string>('OTP_RATE_LIMIT_PER_HOUR', '3'));
    const ttlSeconds = Number(this.config.get<string>('OTP_TTL_SECONDS', '300'));

    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    const recentCount = await this.prisma.otpCode.count({
      where: {
        phone,
        createdAt: { gte: oneHourAgo },
      },
    });

    if (recentCount >= rateLimit) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          code: 'OTP_RATE_LIMITED',
          message: 'Too many OTP requests. Please wait an hour before trying again.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const code = randomInt(100000, 1000000).toString();
    const codeHash = this.hashOtp(phone, code);
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

    await this.prisma.otpCode.create({
      data: {
        phone,
        codeHash,
        expiresAt,
      },
    });

    await this.smsProvider.sendOtp(phone, code);
    this.logger.log(`OTP issued for ${phone}`, 'AuthService');

    return {
      message: 'OTP sent successfully',
      expiresInSeconds: ttlSeconds,
    };
  }

  async verifyOtp(rawPhone: string, code: string): Promise<AuthTokensResponse> {
    const phone = normalizeEthiopianPhone(rawPhone);
    const maxAttempts = Number(this.config.get<string>('OTP_MAX_ATTEMPTS', '5'));

    const latestOtp = await this.prisma.otpCode.findFirst({
      where: {
        phone,
        consumedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!latestOtp) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'OTP_NOT_FOUND',
        message: 'No active OTP found. Please request a new code.',
      });
    }

    if (latestOtp.expiresAt < new Date()) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'OTP_EXPIRED',
        message: 'OTP has expired. Please request a new code.',
      });
    }

    if (latestOtp.attempts >= maxAttempts) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'OTP_MAX_ATTEMPTS',
        message: 'Too many incorrect attempts. Please request a new code.',
      });
    }

    const expectedHash = this.hashOtp(phone, code);
    const isMatch = timingSafeEqual(
      Buffer.from(expectedHash, 'hex'),
      Buffer.from(latestOtp.codeHash, 'hex'),
    );

    if (!isMatch) {
      await this.prisma.otpCode.update({
        where: { id: latestOtp.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_OTP',
        message: 'Invalid verification code.',
      });
    }

    await this.prisma.otpCode.update({
      where: { id: latestOtp.id },
      data: { consumedAt: new Date() },
    });

    return this.signInUserByPhone(phone);
  }

  /**
   * Direct phone login used when OTP_REQUIRED=false (dev/MVP testing without SMS verification).
   */
  async phoneLogin(rawPhone: string): Promise<AuthTokensResponse> {
    const otpRequired = this.config.get<string>('OTP_REQUIRED', 'true') === 'true';
    if (otpRequired) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'OTP_REQUIRED',
        message: 'OTP verification is required to sign in.',
      });
    }

    const phone = normalizeEthiopianPhone(rawPhone);
    return this.signInUserByPhone(phone);
  }

  private async signInUserByPhone(phone: string): Promise<AuthTokensResponse> {
    let user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) {
      user = await this.prisma.user.create({
        data: { phone },
      });
    }

    if (user.isBanned) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'USER_BANNED',
        message: 'This account has been suspended.',
      });
    }

    const { accessToken, refreshToken } = await this.issueTokenPair(user.id, user.phone);
    const dto = toOwnUserDto(user);

    return {
      accessToken,
      refreshToken,
      user: dto,
      isNewUser: dto.isNewUser,
    };
  }

  async refresh(refreshToken: string): Promise<AuthTokensResponse> {
    const tokenHash = this.hashRefreshToken(refreshToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt !== null || stored.expiresAt < new Date()) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: 'INVALID_REFRESH_TOKEN',
        message: 'Refresh token is invalid or expired',
      });
    }

    if (stored.user.isBanned) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'USER_BANNED',
        message: 'This account has been suspended.',
      });
    }

    // Rotate refresh token atomically
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });

    const tokens = await this.issueTokenPair(stored.user.id, stored.user.phone);
    const dto = toOwnUserDto(stored.user);

    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      user: dto,
      isNewUser: dto.isNewUser,
    };
  }

  async logout(userId: string, refreshToken?: string): Promise<{ success: boolean }> {
    if (refreshToken) {
      const tokenHash = this.hashRefreshToken(refreshToken);
      await this.prisma.refreshToken.updateMany({
        where: { userId, tokenHash, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    } else {
      await this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await this.prisma.user.updateMany({
      where: { id: userId, pushToken: { not: null } },
      data: { pushToken: null },
    });

    return { success: true };
  }

  private async issueTokenPair(
    userId: string,
    phone: string,
  ): Promise<{ accessToken: string; refreshToken: string }> {
    const accessTtlSeconds = Number(this.config.get<string>('JWT_ACCESS_TTL_SECONDS', '900'));
    const refreshTtlDays = Number(this.config.get<string>('JWT_REFRESH_TTL_DAYS', '30'));

    const accessToken = await this.jwtService.signAsync(
      { sub: userId, phone, type: 'access' },
      {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: accessTtlSeconds,
      },
    );

    const rawRefresh = randomBytes(48).toString('base64url');
    const tokenHash = this.hashRefreshToken(rawRefresh);
    const expiresAt = new Date(Date.now() + refreshTtlDays * 24 * 60 * 60 * 1000);

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt,
      },
    });

    return { accessToken, refreshToken: rawRefresh };
  }

  private hashOtp(phone: string, code: string): string {
    const secret = this.config.getOrThrow<string>('JWT_ACCESS_SECRET');
    return createHash('sha256').update(`${secret}:otp:${phone}:${code}`).digest('hex');
  }

  private hashRefreshToken(token: string): string {
    const secret = this.config.getOrThrow<string>('JWT_REFRESH_SECRET');
    return createHash('sha256').update(`${secret}:refresh:${token}`).digest('hex');
  }
}
