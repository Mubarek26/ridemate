import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCommuteAlertDto, CreateSavedPlaceDto } from './dto/commute.dto';

const MAX_SAVED_PLACES = 10;
const MAX_COMMUTE_ALERTS = 10;

interface MatchedAlertRow {
  id: string;
  user_id: string;
}

export interface TripAlertCandidate {
  id: string;
  creatorId: string;
  creatorName: string | null;
  creatorGender: string | null;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  destLabel: string;
  destLat: number;
  destLng: number;
  womenOnly: boolean;
}

@Injectable()
export class CommuteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async listSavedPlaces(userId: string) {
    return this.prisma.savedPlace.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      take: 20,
    });
  }

  async createSavedPlace(userId: string, dto: CreateSavedPlaceDto) {
    const count = await this.prisma.savedPlace.count({ where: { userId } });
    if (count >= MAX_SAVED_PLACES) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'MAX_SAVED_PLACES_REACHED',
        message: `You can save up to ${MAX_SAVED_PLACES} places`,
      });
    }

    return this.prisma.savedPlace.create({
      data: {
        userId,
        name: dto.name.trim(),
        label: dto.label.trim(),
        lat: dto.lat,
        lng: dto.lng,
        icon: dto.icon ?? 'pin',
      },
    });
  }

  async deleteSavedPlace(userId: string, id: string): Promise<{ success: boolean }> {
    const existing = await this.prisma.savedPlace.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'SAVED_PLACE_NOT_FOUND',
        message: 'Saved place not found',
      });
    }

    await this.prisma.savedPlace.delete({ where: { id } });
    return { success: true };
  }

  async listCommuteAlerts(userId: string) {
    return this.prisma.commuteAlert.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async createCommuteAlert(userId: string, dto: CreateCommuteAlertDto) {
    const existingNearby = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT id
      FROM "commute_alerts"
      WHERE user_id = ${userId}::uuid
        AND earth_distance(ll_to_earth(pickup_lat, pickup_lng), ll_to_earth(${dto.pickupLat}, ${dto.pickupLng})) <= 300
        AND earth_distance(ll_to_earth(dest_lat, dest_lng), ll_to_earth(${dto.destLat}, ${dto.destLng})) <= 300
      LIMIT 1
    `;

    if (existingNearby.length > 0) {
      return this.prisma.commuteAlert.update({
        where: { id: existingNearby[0].id },
        data: {
          pickupLabel: dto.pickupLabel.trim(),
          destLabel: dto.destLabel.trim(),
          pickupRadiusM: dto.pickupRadiusM ?? 1500,
          destRadiusM: dto.destRadiusM ?? 2000,
          womenOnly: dto.womenOnly ?? false,
          isActive: true,
        },
      });
    }

    const count = await this.prisma.commuteAlert.count({ where: { userId } });
    if (count >= MAX_COMMUTE_ALERTS) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'MAX_COMMUTE_ALERTS_REACHED',
        message: `You can create up to ${MAX_COMMUTE_ALERTS} commute alerts`,
      });
    }

    return this.prisma.commuteAlert.create({
      data: {
        userId,
        pickupLabel: dto.pickupLabel.trim(),
        pickupLat: dto.pickupLat,
        pickupLng: dto.pickupLng,
        destLabel: dto.destLabel.trim(),
        destLat: dto.destLat,
        destLng: dto.destLng,
        pickupRadiusM: dto.pickupRadiusM ?? 1500,
        destRadiusM: dto.destRadiusM ?? 2000,
        womenOnly: dto.womenOnly ?? false,
        isActive: true,
      },
    });
  }

  async toggleCommuteAlert(userId: string, id: string, isActive: boolean) {
    const existing = await this.prisma.commuteAlert.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'COMMUTE_ALERT_NOT_FOUND',
        message: 'Commute alert not found',
      });
    }

    return this.prisma.commuteAlert.update({
      where: { id },
      data: { isActive },
    });
  }

  async deleteCommuteAlert(userId: string, id: string): Promise<{ success: boolean }> {
    const existing = await this.prisma.commuteAlert.findFirst({
      where: { id, userId },
      select: { id: true },
    });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'COMMUTE_ALERT_NOT_FOUND',
        message: 'Commute alert not found',
      });
    }

    await this.prisma.commuteAlert.delete({ where: { id } });
    return { success: true };
  }

  async notifyMatchingAlertsForTrip(
    trip: TripAlertCandidate,
    alreadyNotifiedUserIds: string[] = [],
  ): Promise<string[]> {
    const creatorIsFemale = trip.creatorGender === 'female';
    const matched = await this.prisma.$queryRaw<MatchedAlertRow[]>`
      SELECT ca.id, ca.user_id
      FROM "commute_alerts" ca
      JOIN "users" u ON u.id = ca.user_id
      WHERE ca.is_active = true
        AND u.is_banned = false
        AND ca.user_id <> ${trip.creatorId}::uuid
        AND (NOT ${trip.womenOnly}::boolean OR u.gender = 'female')
        AND (NOT ca.women_only OR ${creatorIsFemale}::boolean)
        AND ll_to_earth(ca.pickup_lat, ca.pickup_lng) <@ earth_box(ll_to_earth(${trip.pickupLat}, ${trip.pickupLng}), ca.pickup_radius_m)
        AND earth_distance(ll_to_earth(ca.pickup_lat, ca.pickup_lng), ll_to_earth(${trip.pickupLat}, ${trip.pickupLng})) <= ca.pickup_radius_m
        AND ll_to_earth(ca.dest_lat, ca.dest_lng) <@ earth_box(ll_to_earth(${trip.destLat}, ${trip.destLng}), ca.dest_radius_m)
        AND earth_distance(ll_to_earth(ca.dest_lat, ca.dest_lng), ll_to_earth(${trip.destLat}, ${trip.destLng})) <= ca.dest_radius_m
        AND NOT EXISTS (
          SELECT 1 FROM "blocks" b
          WHERE (b.blocker_id = ca.user_id AND b.blocked_id = ${trip.creatorId}::uuid)
             OR (b.blocker_id = ${trip.creatorId}::uuid AND b.blocked_id = ca.user_id)
        )
    `;

    if (matched.length === 0) {
      return [];
    }

    const excludeSet = new Set(alreadyNotifiedUserIds);
    const alertIds = matched.map((row) => row.id);
    const recipientUserIds = Array.from(
      new Set(matched.map((row) => row.user_id).filter((uid) => !excludeSet.has(uid))),
    );

    await this.prisma.commuteAlert.updateMany({
      where: { id: { in: alertIds } },
      data: { lastTriggeredAt: new Date() },
    });

    if (recipientUserIds.length > 0) {
      const posterName = trip.creatorName ?? 'A rider';
      await this.notifications.notifyUsers(recipientUserIds, 'route_alert', {
        tripId: trip.id,
        title: 'Route alert: Ride posted!',
        body: `${posterName} posted a ride on your watched route: ${trip.pickupLabel} → ${trip.destLabel}.`,
        actorId: trip.creatorId,
        actorName: trip.creatorName,
      });
    }

    return recipientUserIds;
  }
}
