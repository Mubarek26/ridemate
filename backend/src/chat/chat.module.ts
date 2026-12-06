import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { AppLogger } from '../common/logger/app-logger.service';
import { ChatController } from './chat.controller';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';

@Module({
  imports: [ConfigModule, AuthModule],
  controllers: [ChatController],
  providers: [ChatService, ChatGateway, AppLogger],
  exports: [ChatService, ChatGateway],
})
export class ChatModule {}
