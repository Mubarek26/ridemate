import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UpdateProfileDto } from './dto/users.dto';
import {
  PublicProfileDto,
  toOwnUserDto,
  toPublicProfileDto,
  UserSummaryDto,
} from './user-presenter';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string): Promise<UserSummaryDto> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }
    return toOwnUserDto(user);
  }

  async updateMe(userId: string, dto: UpdateProfileDto): Promise<UserSummaryDto> {
    const user = await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.fullName !== undefined ? { fullName: dto.fullName.trim() } : {}),
        ...(dto.gender !== undefined ? { gender: dto.gender } : {}),
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl } : {}),
        ...(dto.language !== undefined ? { language: dto.language } : {}),
      },
    });
    return toOwnUserDto(user);
  }

  async updatePushToken(userId: string, pushToken: string): Promise<{ success: boolean }> {
    await this.prisma.$transaction(async (tx) => {
      // Ensure one device push token belongs only to the currently signed-in account
      await tx.user.updateMany({
        where: { pushToken, id: { not: userId } },
        data: { pushToken: null },
      });
      await tx.user.update({
        where: { id: userId },
        data: { pushToken },
      });
    });
    return { success: true };
  }

  async getPublicProfile(viewerId: string, targetUserId: string): Promise<PublicProfileDto> {
    const user = await this.prisma.user.findUnique({ where: { id: targetUserId } });
    if (!user) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    const [sharedTrip, block] = await Promise.all([
      this.prisma.tripMember.findFirst({
        where: {
          userId: viewerId,
          status: 'joined',
          trip: {
            members: {
              some: {
                userId: targetUserId,
                status: 'joined',
              },
            },
          },
        },
        select: { id: true },
      }),
      this.prisma.block.findUnique({
        where: {
          blockerId_blockedId: {
            blockerId: viewerId,
            blockedId: targetUserId,
          },
        },
      }),
    ]);

    const revealPhone = viewerId === targetUserId || Boolean(sharedTrip);
    return toPublicProfileDto(user, revealPhone, Boolean(block));
  }

  async blockUser(blockerId: string, blockedId: string): Promise<{ success: boolean }> {
    if (blockerId === blockedId) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CANNOT_BLOCK_SELF',
        message: 'You cannot block yourself',
      });
    }

    const target = await this.prisma.user.findUnique({
      where: { id: blockedId },
      select: { id: true },
    });
    if (!target) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    await this.prisma.block.upsert({
      where: {
        blockerId_blockedId: { blockerId, blockedId },
      },
      create: { blockerId, blockedId },
      update: {},
    });

    return { success: true };
  }

  async unblockUser(blockerId: string, blockedId: string): Promise<{ success: boolean }> {
    await this.prisma.block.deleteMany({
      where: { blockerId, blockedId },
    });
    return { success: true };
  }

  async listBlockedUsers(blockerId: string) {
    const blocks = await this.prisma.block.findMany({
      where: { blockerId },
      include: {
        blocked: {
          select: {
            id: true,
            fullName: true,
            avatarUrl: true,
            ratingAvg: true,
            tripsCompleted: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return blocks.map((b) => ({
      id: b.blocked.id,
      fullName: b.blocked.fullName,
      avatarUrl: b.blocked.avatarUrl,
      ratingAvg: Number(b.blocked.ratingAvg),
      tripsCompleted: b.blocked.tripsCompleted,
      blockedAt: b.createdAt,
    }));
  }
}
