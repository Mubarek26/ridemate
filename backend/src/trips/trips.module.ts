import { Module } from '@nestjs/common';
import { AppLogger } from '../common/logger/app-logger.service';
import { CommuteModule } from '../commute/commute.module';
import { PlacesService } from './places.service';
import { TripsSchedulerService } from './trips-scheduler.service';
import { TripsController } from './trips.controller';
import { TripsService } from './trips.service';

@Module({
  imports: [CommuteModule],
  controllers: [TripsController],
  providers: [TripsService, PlacesService, TripsSchedulerService, AppLogger],
  exports: [TripsService],
})
export class TripsModule {}
