import { Module } from '@nestjs/common';
import { ChatModule } from '../chat/chat.module';
import { TripsModule } from '../trips/trips.module';
import { FareController } from './fare.controller';
import { FareService } from './fare.service';

@Module({
  imports: [TripsModule, ChatModule],
  controllers: [FareController],
  providers: [FareService],
})
export class FareModule {}
