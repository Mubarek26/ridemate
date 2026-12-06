import { Module } from '@nestjs/common';
import { ChatModule } from '../chat/chat.module';
import { TripsModule } from '../trips/trips.module';
import { MembersController } from './members.controller';
import { MembersService } from './members.service';

@Module({
  imports: [TripsModule, ChatModule],
  controllers: [MembersController],
  providers: [MembersService],
  exports: [MembersService],
})
export class MembersModule {}
