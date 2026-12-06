import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AppLogger } from '../common/logger/app-logger.service';
import { SmsModule } from '../sms/sms.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';

@Module({
  imports: [ConfigModule, JwtModule.register({}), SmsModule],
  controllers: [AuthController],
  providers: [AuthService, JwtAuthGuard, AppLogger],
  exports: [JwtAuthGuard, JwtModule],
})
export class AuthModule {}
