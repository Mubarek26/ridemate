import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseFloatPipe,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import {
  CreateTripDto,
  SearchTripsQueryDto,
  SuggestPlacesQueryDto,
  UpdateTripDto,
} from './dto/trips.dto';
import { PlacesService } from './places.service';
import { TripsService } from './trips.service';

@Controller('trips')
export class TripsController {
  constructor(
    private readonly tripsService: TripsService,
    private readonly placesService: PlacesService,
  ) {}

  @Post()
  createTrip(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateTripDto) {
    return this.tripsService.createTrip(user.id, dto);
  }

  @Get('search')
  searchTrips(@CurrentUser() user: AuthenticatedUser, @Query() query: SearchTripsQueryDto) {
    return this.tripsService.searchTrips(user.id, query);
  }

  @Get('nearby')
  nearbyTrips(
    @CurrentUser() user: AuthenticatedUser,
    @Query('lat', ParseFloatPipe) lat: number,
    @Query('lng', ParseFloatPipe) lng: number,
    @Query('radius', new ParseIntPipe({ optional: true })) radius?: number,
  ) {
    return this.tripsService.findNearbyTrips(user.id, lat, lng, radius ?? 5000);
  }

  @Get('mine')
  getMyTrips(
    @CurrentUser() user: AuthenticatedUser,
    @Query('status') status?: 'upcoming' | 'past' | 'requests',
  ) {
    if (status === 'requests') {
      return this.tripsService.getMyRequests(user.id);
    }
    return this.tripsService.getMyTrips(user.id, status === 'past' ? 'past' : 'upcoming');
  }

  @Get('requests/inbox')
  getMyRequests(@CurrentUser() user: AuthenticatedUser) {
    return this.tripsService.getMyRequests(user.id);
  }

  @Get('places/suggest')
  suggestPlaces(@Query() query: SuggestPlacesQueryDto) {
    return this.placesService.suggestPlaces(query.q ?? '', query.lat, query.lng, query.limit ?? 8);
  }

  @Get(':id')
  getTripById(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tripsService.getTripById(user.id, id);
  }

  @Patch(':id')
  updateTrip(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTripDto,
  ) {
    return this.tripsService.updateTrip(user.id, id, dto);
  }

  @Post(':id/cancel')
  @HttpCode(HttpStatus.OK)
  cancelTrip(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tripsService.cancelTrip(user.id, id);
  }

  @Get(':id/matches')
  getMatches(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tripsService.getSuggestedMatchesForTrip(user.id, id);
  }
}
