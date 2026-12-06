import { Body, Controller, HttpCode, HttpStatus, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { SubmitTripRatingsDto } from './dto/ratings.dto';
import { RatingsService } from './ratings.service';

@Controller('trips/:id/ratings')
export class RatingsController {
  constructor(private readonly ratingsService: RatingsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  submitRatings(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) tripId: string,
    @Body() dto: SubmitTripRatingsDto,
  ) {
    return this.ratingsService.submitRatings(user.id, tripId, dto.ratings);
  }
}
