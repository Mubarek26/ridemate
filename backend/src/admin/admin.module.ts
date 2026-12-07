import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { ChatModule } from '../chat/chat.module';
import { AppLogger } from '../common/logger/app-logger.service';
import { AdminController } from './admin.controller';
import { AdminAuthGuard } from './admin.guard';
import { AdminService } from './admin.service';

@Module({
  imports: [ConfigModule, AuthModule, ChatModule],
  controllers: [AdminController],
  providers: [AdminAuthGuard, AdminService, AppLogger],
})
export class AdminModule {}
