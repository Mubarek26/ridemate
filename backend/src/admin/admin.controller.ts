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
  Query,
  UseGuards,
} from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { AdminAuthGuard } from './admin.guard';
import { AdminPublic, AdminRoles, AuthenticatedAdmin, CurrentAdmin } from './admin-roles.decorator';
import { AdminService } from './admin.service';
import {
  AdjustNoShowsDto,
  AdminForceCancelDto,
  AdminLoginDto,
  AdminReportsQueryDto,
  AdminTripsQueryDto,
  AdminUsersQueryDto,
  BroadcastNotificationDto,
  CreateStaffDto,
  SetBanDto,
  UpdateBroadcastDto,
  UpdateReportDto,
  UpdateStaffDto,
  UpdateSystemSettingsDto,
} from './dto/admin.dto';

@Public()
@UseGuards(AdminAuthGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @AdminPublic()
  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  login(@Body() dto: AdminLoginDto) {
    return this.adminService.login(dto.email, dto.password);
  }

  @Get('auth/me')
  me(@CurrentAdmin() admin: AuthenticatedAdmin) {
    return admin;
  }

  @Get('analytics/overview')
  getOverview() {
    return this.adminService.getOverview();
  }

  @Get('analytics/hotspots')
  getHotspots() {
    return this.adminService.getHotspots();
  }

  @Get('users')
  @AdminRoles('super_admin', 'moderator', 'support')
  listUsers(@Query() query: AdminUsersQueryDto) {
    return this.adminService.listUsers(query);
  }

  @Get('users/:id')
  @AdminRoles('super_admin', 'moderator', 'support')
  getUserDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.getUserDetail(id);
  }

  @Patch('users/:id/ban')
  @AdminRoles('super_admin', 'moderator')
  setUserBan(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SetBanDto,
  ) {
    return this.adminService.setUserBan(admin, id, dto);
  }

  @Patch('users/:id/no-shows')
  @AdminRoles('super_admin', 'moderator', 'support')
  adjustNoShows(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdjustNoShowsDto,
  ) {
    return this.adminService.adjustNoShows(admin, id, dto);
  }

  @Get('trips')
  @AdminRoles('super_admin', 'moderator', 'support')
  listTrips(@Query() query: AdminTripsQueryDto) {
    return this.adminService.listTrips(query);
  }

  @Get('trips/:id')
  @AdminRoles('super_admin', 'moderator', 'support')
  getTripDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.adminService.getTripDetail(id);
  }

  @Post('trips/:id/cancel')
  @HttpCode(HttpStatus.OK)
  @AdminRoles('super_admin', 'moderator')
  forceCancelTrip(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AdminForceCancelDto,
  ) {
    return this.adminService.forceCancelTrip(admin, id, dto);
  }

  @Get('reports')
  @AdminRoles('super_admin', 'moderator', 'support')
  listReports(@Query() query: AdminReportsQueryDto) {
    return this.adminService.listReports(query);
  }

  @Patch('reports/:id')
  @AdminRoles('super_admin', 'moderator', 'support')
  updateReport(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReportDto,
  ) {
    return this.adminService.updateReport(admin, id, dto);
  }

  @Get('notifications/broadcasts')
  @AdminRoles('super_admin', 'moderator')
  listBroadcasts(@Query('page') page?: string, @Query('limit') limit?: string) {
    const parsedPage = page ? Math.max(1, parseInt(page, 10) || 1) : 1;
    const parsedLimit = limit ? Math.min(100, Math.max(1, parseInt(limit, 10) || 25)) : 25;
    return this.adminService.listBroadcasts(parsedPage, parsedLimit);
  }

  @Post('notifications/broadcast')
  @HttpCode(HttpStatus.OK)
  @AdminRoles('super_admin', 'moderator')
  sendBroadcast(@CurrentAdmin() admin: AuthenticatedAdmin, @Body() dto: BroadcastNotificationDto) {
    return this.adminService.sendBroadcast(admin, dto);
  }

  @Patch('notifications/broadcasts/:id')
  @AdminRoles('super_admin', 'moderator')
  updateBroadcast(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateBroadcastDto,
  ) {
    return this.adminService.updateBroadcast(admin, id, dto);
  }

  @Delete('notifications/broadcasts/:id')
  @AdminRoles('super_admin', 'moderator')
  deleteBroadcast(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.adminService.deleteBroadcast(admin, id);
  }

  @Get('staff')
  @AdminRoles('super_admin')
  listStaff() {
    return this.adminService.listStaff();
  }

  @Post('staff')
  @AdminRoles('super_admin')
  createStaff(@CurrentAdmin() admin: AuthenticatedAdmin, @Body() dto: CreateStaffDto) {
    return this.adminService.createStaff(admin, dto);
  }

  @Patch('staff/:id')
  @AdminRoles('super_admin')
  updateStaff(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffDto,
  ) {
    return this.adminService.updateStaff(admin, id, dto);
  }

  @Get('settings')
  @AdminRoles('super_admin')
  getSettings() {
    return this.adminService.getSettings();
  }

  @Patch('settings')
  @AdminRoles('super_admin')
  updateSettings(@CurrentAdmin() admin: AuthenticatedAdmin, @Body() dto: UpdateSystemSettingsDto) {
    return this.adminService.updateSettings(admin, dto);
  }

  @Get('audit-logs')
  @AdminRoles('super_admin')
  listAuditLogs(@Query('page') page?: string, @Query('limit') limit?: string) {
    const parsedPage = page ? Math.max(1, parseInt(page, 10) || 1) : 1;
    const parsedLimit = limit ? Math.min(100, Math.max(1, parseInt(limit, 10) || 50)) : 50;
    return this.adminService.listAuditLogs(parsedPage, parsedLimit);
  }
}
