import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { BookRideDetailsDto, MarkPaidDto, SetFareDto } from './dto/fare.dto';
import { FareService } from './fare.service';

@Controller('trips/:id')
export class FareController {
  constructor(private readonly fareService: FareService) {}

  @Post('book-intent')
  @HttpCode(HttpStatus.OK)
  claimBookerRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) tripId: string,
  ) {
    return this.fareService.claimBookerRole(user.id, tripId);
  }

  @Put('fare')
  setFare(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) tripId: string,
    @Body() dto: SetFareDto,
  ) {
    return this.fareService.setFare(user.id, tripId, dto.finalFareEtb);
  }

  @Post('confirm-share')
  @HttpCode(HttpStatus.OK)
  confirmShare(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) tripId: string) {
    return this.fareService.confirmShare(user.id, tripId);
  }

  @Post('mark-booked')
  @HttpCode(HttpStatus.OK)
  markBooked(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) tripId: string,
    @Body() dto?: BookRideDetailsDto,
  ) {
    return this.fareService.markBooked(user.id, tripId, dto);
  }

  @Patch('ride-details')
  updateRideDetails(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) tripId: string,
    @Body() dto: BookRideDetailsDto,
  ) {
    return this.fareService.updateRideDetails(user.id, tripId, dto);
  }

  @Post('members/:userId/paid')
  @HttpCode(HttpStatus.OK)
  markMemberPaid(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) tripId: string,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
    @Body() dto?: MarkPaidDto,
  ) {
    return this.fareService.markMemberPaid(user.id, tripId, targetUserId, dto?.paymentMethod);
  }

  @Post('members/:userId/no-show')
  @HttpCode(HttpStatus.OK)
  markMemberNoShow(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) tripId: string,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
  ) {
    return this.fareService.markMemberNoShow(user.id, tripId, targetUserId);
  }

  @Post('complete')
  @HttpCode(HttpStatus.OK)
  completeTrip(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) tripId: string) {
    return this.fareService.completeTrip(user.id, tripId);
  }
}
