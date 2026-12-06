import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { UpdateProfileDto, UpdatePushTokenDto } from './dto/users.dto';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getMe(user.id);
  }

  @Patch('me')
  updateMe(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.usersService.updateMe(user.id, dto);
  }

  @Put('me/push-token')
  updatePushToken(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdatePushTokenDto) {
    return this.usersService.updatePushToken(user.id, dto.pushToken);
  }

  @Get('me/blocks')
  listBlocked(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.listBlockedUsers(user.id);
  }

  @Get(':id')
  getPublicProfile(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.getPublicProfile(user.id, id);
  }

  @Post(':id/block')
  @HttpCode(HttpStatus.OK)
  blockUser(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.blockUser(user.id, id);
  }

  @Delete(':id/block')
  unblockUser(@CurrentUser() user: AuthenticatedUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.usersService.unblockUser(user.id, id);
  }
}
