import {
  Controller,
  Delete,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { MembersService } from './members.service';

@Controller('trips/:id')
export class MembersController {
  constructor(private readonly membersService: MembersService) {}

  @Post('requests')
  requestJoin(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) tripId: string) {
    return this.membersService.requestJoin(user.id, tripId);
  }

  @Post('members/:userId/accept')
  @HttpCode(HttpStatus.OK)
  acceptMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) tripId: string,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
  ) {
    return this.membersService.acceptMember(user.id, tripId, targetUserId);
  }

  @Post('members/:userId/reject')
  @HttpCode(HttpStatus.OK)
  rejectMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) tripId: string,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
  ) {
    return this.membersService.rejectMember(user.id, tripId, targetUserId);
  }

  @Delete('members/:userId')
  removeMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) tripId: string,
    @Param('userId', ParseUUIDPipe) targetUserId: string,
  ) {
    return this.membersService.removeMember(user.id, tripId, targetUserId);
  }

  @Post('leave')
  @HttpCode(HttpStatus.OK)
  leaveTrip(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) tripId: string) {
    return this.membersService.leaveTrip(user.id, tripId);
  }
}
