import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/current-user.decorator';
import { CommuteService } from './commute.service';
import {
  CreateCommuteAlertDto,
  CreateSavedPlaceDto,
  UpdateCommuteAlertDto,
} from './dto/commute.dto';

@Controller('commute')
export class CommuteController {
  constructor(private readonly commuteService: CommuteService) {}

  @Get('places')
  listSavedPlaces(@CurrentUser() user: AuthenticatedUser) {
    return this.commuteService.listSavedPlaces(user.id);
  }

  @Post('places')
  createSavedPlace(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateSavedPlaceDto) {
    return this.commuteService.createSavedPlace(user.id, dto);
  }

  @Delete('places/:id')
  deleteSavedPlace(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.commuteService.deleteSavedPlace(user.id, id);
  }

  @Get('alerts')
  listCommuteAlerts(@CurrentUser() user: AuthenticatedUser) {
    return this.commuteService.listCommuteAlerts(user.id);
  }

  @Post('alerts')
  createCommuteAlert(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateCommuteAlertDto) {
    return this.commuteService.createCommuteAlert(user.id, dto);
  }

  @Patch('alerts/:id')
  toggleCommuteAlert(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: UpdateCommuteAlertDto,
  ) {
    return this.commuteService.toggleCommuteAlert(user.id, id, dto.isActive);
  }

  @Delete('alerts/:id')
  deleteCommuteAlert(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.commuteService.deleteCommuteAlert(user.id, id);
  }
}
