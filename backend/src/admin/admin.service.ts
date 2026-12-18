import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleInit,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { ChatGateway } from '../chat/chat.gateway';
import { ChatService } from '../chat/chat.service';
import { AppLogger } from '../common/logger/app-logger.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { isUserFlagged } from '../users/user-presenter';
import { hashAdminPassword, verifyAdminPassword } from './admin-password.util';
import { AuthenticatedAdmin } from './admin-roles.decorator';
import {
  AdjustNoShowsDto,
  AdminForceCancelDto,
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

export interface SystemSettingsPayload {
  matchPickupRadiusM: number;
  matchDestRadiusM: number;
  matchTimeWindowMinutes: number;
  maxSeatsPerTrip: number;
  tripDailyCreateLimit: number;
  otpRequired: boolean;
  autoFlagMinAvg: number;
  autoFlagMaxNoShows: number;
}

@Injectable()
export class AdminService implements OnModuleInit {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly jwtService: JwtService,
    private readonly logger: AppLogger,
    private readonly notifications: NotificationsService,
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const count = await this.prisma.adminUser.count();
      if (count > 0) {
        return;
      }
      const email = this.config.get<string>('ADMIN_SEED_EMAIL')?.trim().toLowerCase();
      const password = this.config.get<string>('ADMIN_SEED_PASSWORD');
      if (!email || !password) {
        return;
      }

      await this.prisma.adminUser.create({
        data: {
          email,
          fullName: 'Super Admin',
          passwordHash: hashAdminPassword(password),
          role: 'super_admin',
          isActive: true,
        },
      });
      this.logger.log(`Seeded initial super_admin account: ${email}`, 'AdminService');
    } catch (error) {
      this.logger.warn(
        `Skipping admin seed check: ${error instanceof Error ? error.message : String(error)}`,
        'AdminService',
      );
    }
  }

  async login(rawEmail: string, password: string) {
    const email = rawEmail.trim().toLowerCase();
    const admin = await this.prisma.adminUser.findUnique({ where: { email } });
    if (!admin || !admin.isActive || !verifyAdminPassword(password, admin.passwordHash)) {
      throw new UnauthorizedException({
        statusCode: 401,
        code: 'INVALID_ADMIN_CREDENTIALS',
        message: 'Invalid email or password',
      });
    }

    await this.prisma.adminUser.update({
      where: { id: admin.id },
      data: { lastLoginAt: new Date() },
    });

    const secret =
      this.config.get<string>('ADMIN_JWT_SECRET') ??
      this.config.getOrThrow<string>('JWT_ACCESS_SECRET');
    const accessToken = await this.jwtService.signAsync(
      {
        sub: admin.id,
        email: admin.email,
        role: admin.role,
        type: 'admin_access',
      },
      { secret, expiresIn: '12h' },
    );

    await this.recordAudit(
      {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role,
      },
      'ADMIN_LOGIN',
      'staff',
      admin.id,
    );

    return {
      accessToken,
      admin: {
        id: admin.id,
        email: admin.email,
        fullName: admin.fullName,
        role: admin.role,
      },
    };
  }

  async getOverview() {
    const fourteenDaysAgo = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000);
    fourteenDaysAgo.setHours(0, 0, 0, 0);

    const [
      totalUsers,
      bannedUsers,
      flaggedUsersRaw,
      tripsByStatus,
      openReports,
      fareAgg,
      dailyTripsRaw,
      topRoutesRaw,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { isBanned: true } }),
      this.prisma.$queryRaw<Array<{ count: number }>>`
        SELECT COUNT(*)::int AS count
        FROM "users"
        WHERE (rating_count >= 5 AND rating_avg < 3.0) OR no_show_count >= 3
      `,
      this.prisma.trip.groupBy({
        by: ['status'],
        _count: { _all: true },
      }),
      this.prisma.report.count({ where: { status: { in: ['open', 'investigating'] } } }),
      this.prisma.trip.aggregate({
        where: { finalFareEtb: { not: null } },
        _avg: { finalFareEtb: true },
      }),
      this.prisma.$queryRaw<Array<{ day: string; count: number }>>`
        SELECT TO_CHAR(DATE_TRUNC('day', created_at), 'YYYY-MM-DD') AS day, COUNT(*)::int AS count
        FROM "trips"
        WHERE created_at >= ${fourteenDaysAgo}
        GROUP BY DATE_TRUNC('day', created_at)
        ORDER BY DATE_TRUNC('day', created_at) ASC
      `,
      this.prisma.$queryRaw<
        Array<{ pickup_label: string; dest_label: string; trips_count: number }>
      >`
        SELECT pickup_label, dest_label, COUNT(*)::int AS trips_count
        FROM "trips"
        GROUP BY pickup_label, dest_label
        ORDER BY trips_count DESC
        LIMIT 8
      `,
    ]);

    const statusCounts: Record<string, number> = {
      open: 0,
      full: 0,
      booked: 0,
      completed: 0,
      cancelled: 0,
    };
    let totalTrips = 0;
    for (const row of tripsByStatus) {
      statusCounts[row.status] = row._count._all;
      totalTrips += row._count._all;
    }

    const finishedTrips = statusCounts.completed + statusCounts.cancelled;
    const completionRate =
      finishedTrips > 0 ? Math.round((statusCounts.completed / finishedTrips) * 100) : 0;

    return {
      kpis: {
        totalUsers,
        bannedUsers,
        flaggedUsers: flaggedUsersRaw[0]?.count ?? 0,
        totalTrips,
        activeTrips: statusCounts.open + statusCounts.full + statusCounts.booked,
        completedTrips: statusCounts.completed,
        cancelledTrips: statusCounts.cancelled,
        completionRate,
        openReports,
        avgFinalFareEtb: Math.round(Number(fareAgg._avg.finalFareEtb ?? 0)),
      },
      tripsByStatus: statusCounts,
      dailyTrips: dailyTripsRaw,
      topRoutes: topRoutesRaw.map((r) => ({
        pickupLabel: r.pickup_label,
        destLabel: r.dest_label,
        tripsCount: Number(r.trips_count),
      })),
    };
  }

  async getHotspots() {
    const rows = await this.prisma.$queryRaw<
      Array<{ label: string; lat: number; lng: number; count: number }>
    >`
      SELECT pickup_label AS label, AVG(pickup_lat)::double precision AS lat, AVG(pickup_lng)::double precision AS lng, COUNT(*)::int AS count
      FROM "trips"
      GROUP BY pickup_label
      ORDER BY count DESC
      LIMIT 40
    `;
    return rows.map((r) => ({
      label: r.label,
      lat: Number(r.lat),
      lng: Number(r.lng),
      count: Number(r.count),
    }));
  }

  async listUsers(query: AdminUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;
    const q = query.q?.trim();

    const where: Prisma.UserWhereInput = {
      ...(q
        ? {
            OR: [
              { phone: { contains: q, mode: 'insensitive' } },
              { fullName: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(query.filter === 'banned' ? { isBanned: true } : {}),
      ...(query.filter === 'active' ? { isBanned: false } : {}),
      ...(query.filter === 'flagged'
        ? {
            OR: [
              { noShowCount: { gte: 3 } },
              { AND: [{ ratingCount: { gte: 5 } }, { ratingAvg: { lt: 3.0 } }] },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items: items.map((u) => ({
        id: u.id,
        phone: u.phone,
        fullName: u.fullName,
        gender: u.gender,
        ratingAvg: Number(u.ratingAvg),
        ratingCount: u.ratingCount,
        tripsCompleted: u.tripsCompleted,
        noShowCount: u.noShowCount,
        language: u.language,
        isBanned: u.isBanned,
        banReason: u.banReason,
        bannedAt: u.bannedAt,
        isFlagged: isUserFlagged(u),
        createdAt: u.createdAt,
      })),
      total,
      page,
      limit,
    };
  }

  async getUserDetail(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        createdTrips: { orderBy: { createdAt: 'desc' }, take: 15 },
        reportsAgainst: {
          include: { reporter: { select: { id: true, fullName: true, phone: true } } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
        ratingsReceived: {
          include: { rater: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: 'desc' },
          take: 20,
        },
      },
    });
    if (!user) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    return {
      ...user,
      ratingAvg: Number(user.ratingAvg),
      isFlagged: isUserFlagged(user),
    };
  }

  async setUserBan(admin: AuthenticatedAdmin, userId: string, dto: SetBanDto) {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId },
        data: {
          isBanned: dto.isBanned,
          banReason: dto.isBanned ? dto.reason?.trim() || 'Suspended by administrator' : null,
          bannedAt: dto.isBanned ? new Date() : null,
          bannedBy: dto.isBanned ? admin.id : null,
        },
      });

      if (dto.isBanned) {
        await tx.refreshToken.updateMany({
          where: { userId, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      return user;
    });

    await this.recordAudit(
      admin,
      dto.isBanned ? 'USER_BANNED' : 'USER_UNBANNED',
      'user',
      userId,
      dto.reason,
      { phone: updated.phone },
    );

    return {
      id: updated.id,
      phone: updated.phone,
      fullName: updated.fullName,
      isBanned: updated.isBanned,
      banReason: updated.banReason,
      bannedAt: updated.bannedAt,
    };
  }

  async adjustNoShows(admin: AuthenticatedAdmin, userId: string, dto: AdjustNoShowsDto) {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    const updated = await this.prisma.user.update({
      where: { id: userId },
      data: { noShowCount: dto.noShowCount },
    });

    await this.recordAudit(admin, 'USER_NOSHOW_ADJUSTED', 'user', userId, dto.reason, {
      previous: existing.noShowCount,
      next: dto.noShowCount,
    });

    return {
      id: updated.id,
      noShowCount: updated.noShowCount,
      isFlagged: isUserFlagged(updated),
    };
  }

  async listTrips(query: AdminTripsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;
    const q = query.q?.trim();

    const where: Prisma.TripWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(q
        ? {
            OR: [
              { pickupLabel: { contains: q, mode: 'insensitive' } },
              { destLabel: { contains: q, mode: 'insensitive' } },
              { plateNumber: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.trip.findMany({
        where,
        include: {
          creator: { select: { id: true, fullName: true, phone: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.trip.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async getTripDetail(tripId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        creator: {
          select: {
            id: true,
            fullName: true,
            phone: true,
            ratingAvg: true,
            tripsCompleted: true,
            noShowCount: true,
          },
        },
        members: {
          include: {
            user: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                ratingAvg: true,
                noShowCount: true,
              },
            },
          },
          orderBy: { createdAt: 'asc' },
        },
        messages: {
          include: {
            sender: { select: { id: true, fullName: true, phone: true } },
          },
          orderBy: { createdAt: 'asc' },
          take: 200,
        },
        reports: true,
      },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    return trip;
  }

  async forceCancelTrip(admin: AuthenticatedAdmin, tripId: string, dto: AdminForceCancelDto) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { members: { where: { status: { in: ['joined', 'requested'] } } } },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.status === 'completed' || trip.status === 'cancelled') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_ALREADY_CLOSED',
        message: `Trip is already ${trip.status}`,
      });
    }

    await this.prisma.trip.update({
      where: { id: tripId },
      data: { status: 'cancelled' },
    });

    const sysMsg = await this.chatService.createSystemMessage(
      tripId,
      `Trip was cancelled by RideMate moderation (${dto.reason.trim()}). Chat is now read-only.`,
    );
    this.chatGateway.emitNewMessage(tripId, sysMsg);
    this.chatGateway.emitTripUpdated(tripId, 'admin_cancelled');

    const memberIds = trip.members.map((m) => m.userId);
    if (memberIds.length > 0) {
      await this.notifications.notifyUsers(memberIds, 'trip_cancelled', {
        tripId,
        title: 'Trip cancelled by support',
        body: `Your trip (${trip.pickupLabel} → ${trip.destLabel}) was cancelled: ${dto.reason.trim()}`,
      });
    }

    await this.recordAudit(admin, 'TRIP_FORCE_CANCELLED', 'trip', tripId, dto.reason);
    return this.getTripDetail(tripId);
  }

  async listReports(query: AdminReportsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const skip = (page - 1) * limit;

    const where: Prisma.ReportWhereInput = {
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.report.findMany({
        where,
        include: {
          reporter: { select: { id: true, fullName: true, phone: true } },
          reportedUser: {
            select: {
              id: true,
              fullName: true,
              phone: true,
              isBanned: true,
              noShowCount: true,
              ratingAvg: true,
              ratingCount: true,
            },
          },
          assignedTo: { select: { id: true, fullName: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.report.count({ where }),
    ]);

    return { items, total, page, limit };
  }

  async updateReport(admin: AuthenticatedAdmin, reportId: string, dto: UpdateReportDto) {
    const existing = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'REPORT_NOT_FOUND',
        message: 'Report not found',
      });
    }

    const isDone = dto.status === 'resolved' || dto.status === 'dismissed';
    const updated = await this.prisma.report.update({
      where: { id: reportId },
      data: {
        status: dto.status,
        assignedToId: admin.id ?? existing.assignedToId,
        ...(dto.resolutionNote !== undefined ? { resolutionNote: dto.resolutionNote.trim() } : {}),
        resolvedAt: isDone ? new Date() : null,
      },
    });

    if (dto.banReportedUser) {
      await this.setUserBan(admin, existing.reportedUserId, {
        isBanned: true,
        reason: dto.resolutionNote?.trim() || `Banned from report ${reportId}`,
      });
    }

    await this.recordAudit(admin, 'REPORT_UPDATED', 'report', reportId, dto.resolutionNote, {
      status: dto.status,
      banReportedUser: Boolean(dto.banReportedUser),
    });

    return updated;
  }

  async listBroadcasts(page = 1, limit = 25) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.broadcast.findMany({
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          createdBy: { select: { id: true, email: true, fullName: true } },
        },
      }),
      this.prisma.broadcast.count(),
    ]);

    return { items, total, page, limit };
  }

  async sendBroadcast(admin: AuthenticatedAdmin, dto: BroadcastNotificationDto) {
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    let userIds: string[] = [];

    if (dto.segment === 'all') {
      const users = await this.prisma.user.findMany({
        where: { isBanned: false },
        select: { id: true },
      });
      userIds = users.map((u) => u.id);
    } else if (dto.segment === 'active_7d') {
      const users = await this.prisma.user.findMany({
        where: {
          isBanned: false,
          OR: [
            { createdTrips: { some: { createdAt: { gte: sevenDaysAgo } } } },
            { tripMemberships: { some: { createdAt: { gte: sevenDaysAgo } } } },
          ],
        },
        select: { id: true },
      });
      userIds = users.map((u) => u.id);
    } else {
      const users = await this.prisma.user.findMany({
        where: {
          isBanned: false,
          OR: [
            { noShowCount: { gte: 3 } },
            { AND: [{ ratingCount: { gte: 5 } }, { ratingAvg: { lt: 3.0 } }] },
          ],
        },
        select: { id: true },
      });
      userIds = users.map((u) => u.id);
    }

    const title = dto.title.trim();
    const body = dto.body.trim();

    const broadcast = await this.prisma.broadcast.create({
      data: {
        segment: dto.segment,
        title,
        body,
        recipientCount: userIds.length,
        createdById: admin.id,
      },
      include: {
        createdBy: { select: { id: true, email: true, fullName: true } },
      },
    });

    if (userIds.length > 0) {
      await this.notifications.notifyUsers(
        userIds,
        'trip_match',
        {
          title,
          body,
          broadcastId: broadcast.id,
        },
        true,
        broadcast.id,
      );
    }

    await this.recordAudit(admin, 'BROADCAST_SENT', 'broadcast', broadcast.id, title, {
      segment: dto.segment,
      recipientCount: userIds.length,
    });

    return { success: true, recipientCount: userIds.length, broadcast };
  }

  async updateBroadcast(admin: AuthenticatedAdmin, id: string, dto: UpdateBroadcastDto) {
    const existing = await this.prisma.broadcast.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Broadcast not found');
    }

    const nextTitle = dto.title !== undefined ? dto.title.trim() : existing.title;
    const nextBody = dto.body !== undefined ? dto.body.trim() : existing.body;

    if (!nextTitle || !nextBody) {
      throw new BadRequestException('Title and message cannot be empty');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.broadcast.update({
        where: { id },
        data: { title: nextTitle, body: nextBody },
        include: {
          createdBy: { select: { id: true, email: true, fullName: true } },
        },
      });

      await tx.notification.updateMany({
        where: { broadcastId: id },
        data: {
          payload: {
            title: nextTitle,
            body: nextBody,
            broadcastId: id,
          } as Prisma.InputJsonValue,
        },
      });

      return saved;
    });

    await this.recordAudit(admin, 'BROADCAST_UPDATED', 'broadcast', id, nextTitle);

    return updated;
  }

  async deleteBroadcast(admin: AuthenticatedAdmin, id: string) {
    const existing = await this.prisma.broadcast.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Broadcast not found');
    }

    await this.prisma.broadcast.delete({ where: { id } });
    await this.recordAudit(admin, 'BROADCAST_DELETED', 'broadcast', id, existing.title);

    return { success: true, id };
  }

  async listStaff() {
    return this.prisma.adminUser.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
  }

  async createStaff(admin: AuthenticatedAdmin, dto: CreateStaffDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.prisma.adminUser.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException({
        statusCode: 409,
        code: 'ADMIN_EMAIL_EXISTS',
        message: 'An admin user with this email already exists',
      });
    }

    const created = await this.prisma.adminUser.create({
      data: {
        email,
        fullName: dto.fullName.trim(),
        passwordHash: hashAdminPassword(dto.password),
        role: dto.role,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
    });

    await this.recordAudit(admin, 'STAFF_CREATED', 'staff', created.id, undefined, {
      email: created.email,
      role: created.role,
    });

    return created;
  }

  async updateStaff(admin: AuthenticatedAdmin, staffId: string, dto: UpdateStaffDto) {
    const existing = await this.prisma.adminUser.findUnique({ where: { id: staffId } });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'STAFF_NOT_FOUND',
        message: 'Staff user not found',
      });
    }
    if (admin.id === staffId && dto.isActive === false) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CANNOT_DISABLE_SELF',
        message: 'You cannot deactivate your own admin account',
      });
    }

    const updated = await this.prisma.adminUser.update({
      where: { id: staffId },
      data: {
        ...(dto.role !== undefined ? { role: dto.role } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
        ...(dto.password ? { passwordHash: hashAdminPassword(dto.password) } : {}),
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
      },
    });

    await this.recordAudit(admin, 'STAFF_UPDATED', 'staff', staffId, undefined, {
      role: updated.role,
      isActive: updated.isActive,
    });

    return updated;
  }

  async getSettings(): Promise<SystemSettingsPayload> {
    const defaults: SystemSettingsPayload = {
      matchPickupRadiusM: Number(this.config.get<string>('MATCH_PICKUP_RADIUS_M', '1000')),
      matchDestRadiusM: Number(this.config.get<string>('MATCH_DEST_RADIUS_M', '1500')),
      matchTimeWindowMinutes: Number(this.config.get<string>('MATCH_TIME_WINDOW_MINUTES', '30')),
      maxSeatsPerTrip: Number(this.config.get<string>('MAX_SEATS_PER_TRIP', '4')),
      tripDailyCreateLimit: Number(this.config.get<string>('TRIP_DAILY_CREATE_LIMIT', '10')),
      otpRequired: this.config.get<string>('OTP_REQUIRED', 'true') === 'true',
      autoFlagMinAvg: 3.0,
      autoFlagMaxNoShows: 3,
    };

    const rows = await this.prisma.systemSetting.findMany();
    const map = new Map(rows.map((r) => [r.key, r.value]));

    return {
      matchPickupRadiusM:
        typeof map.get('matchPickupRadiusM') === 'number'
          ? (map.get('matchPickupRadiusM') as number)
          : defaults.matchPickupRadiusM,
      matchDestRadiusM:
        typeof map.get('matchDestRadiusM') === 'number'
          ? (map.get('matchDestRadiusM') as number)
          : defaults.matchDestRadiusM,
      matchTimeWindowMinutes:
        typeof map.get('matchTimeWindowMinutes') === 'number'
          ? (map.get('matchTimeWindowMinutes') as number)
          : defaults.matchTimeWindowMinutes,
      maxSeatsPerTrip:
        typeof map.get('maxSeatsPerTrip') === 'number'
          ? (map.get('maxSeatsPerTrip') as number)
          : defaults.maxSeatsPerTrip,
      tripDailyCreateLimit:
        typeof map.get('tripDailyCreateLimit') === 'number'
          ? (map.get('tripDailyCreateLimit') as number)
          : defaults.tripDailyCreateLimit,
      otpRequired:
        typeof map.get('otpRequired') === 'boolean'
          ? (map.get('otpRequired') as boolean)
          : defaults.otpRequired,
      autoFlagMinAvg:
        typeof map.get('autoFlagMinAvg') === 'number'
          ? (map.get('autoFlagMinAvg') as number)
          : defaults.autoFlagMinAvg,
      autoFlagMaxNoShows:
        typeof map.get('autoFlagMaxNoShows') === 'number'
          ? (map.get('autoFlagMaxNoShows') as number)
          : defaults.autoFlagMaxNoShows,
    };
  }

  async updateSettings(
    admin: AuthenticatedAdmin,
    dto: UpdateSystemSettingsDto,
  ): Promise<SystemSettingsPayload> {
    const entries = Object.entries(dto).filter(([, value]) => value !== undefined);
    await this.prisma.$transaction(async (tx) => {
      for (const [key, value] of entries) {
        await tx.systemSetting.upsert({
          where: { key },
          create: {
            key,
            value: value as Prisma.InputJsonValue,
            updatedById: admin.id,
          },
          update: {
            value: value as Prisma.InputJsonValue,
            updatedById: admin.id,
          },
        });
      }
    });

    await this.recordAudit(
      admin,
      'SETTINGS_UPDATED',
      'setting',
      'system',
      undefined,
      dto as Record<string, unknown>,
    );

    return this.getSettings();
  }

  async listAuditLogs(page = 1, limit = 50) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      this.prisma.adminAuditLog.findMany({
        include: {
          admin: { select: { id: true, email: true, fullName: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.adminAuditLog.count(),
    ]);
    return { items, total, page, limit };
  }

  private async recordAudit(
    admin: AuthenticatedAdmin,
    action: string,
    targetType: string,
    targetId?: string,
    reason?: string,
    metadata?: Record<string, unknown>,
  ): Promise<void> {
    await this.prisma.adminAuditLog.create({
      data: {
        adminId: admin.id,
        action,
        targetType,
        targetId: targetId ?? null,
        reason: reason ?? null,
        metadata: (metadata ?? {}) as Prisma.InputJsonValue,
        ipAddress: admin.ipAddress ?? null,
      },
    });
  }
}
