import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, TripStatus } from '@prisma/client';
import { randomUUID } from 'crypto';
import { maskPhoneNumber } from '../common/utils/phone.util';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { isUserFlagged } from '../users/user-presenter';
import { CreateTripDto, SearchTripsQueryDto, UpdateTripDto } from './dto/trips.dto';
import { computeMatchScore, doDepartureTimesOverlap } from './matching.util';
import { assertValidTripTransition, nextStatusAfterSeatChange } from './trip-state-machine';

interface RawSearchTripRow {
  id: string;
  creator_id: string;
  pickup_label: string;
  pickup_lat: number;
  pickup_lng: number;
  dest_label: string;
  dest_lat: number;
  dest_lng: number;
  depart_at: Date;
  seats_total: number;
  seats_taken: number;
  estimated_fare_etb: number | null;
  final_fare_etb: number | null;
  booker_id: string | null;
  women_only: boolean;
  notes: string | null;
  status: TripStatus;
  created_at: Date;
  pickup_distance_m: number;
  dest_distance_m: number;
  time_diff_minutes: number;
  creator_full_name: string | null;
  creator_gender: string | null;
  creator_avatar_url: string | null;
  creator_rating_avg: string;
  creator_rating_count: number;
  creator_trips_completed: number;
  creator_no_show_count: number;
}

export interface SearchTripResult {
  id: string;
  creatorId: string;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  destLabel: string;
  destLat: number;
  destLng: number;
  departAt: string;
  seatsTotal: number;
  seatsTaken: number;
  seatsAvailable: number;
  estimatedFareEtb: number | null;
  finalFareEtb: number | null;
  bookerId: string | null;
  womenOnly: boolean;
  notes: string | null;
  status: TripStatus;
  pickupDistanceM: number;
  destDistanceM: number;
  timeDiffMinutes: number;
  matchScore: number;
  creator: {
    id: string;
    fullName: string | null;
    gender: string | null;
    avatarUrl: string | null;
    ratingAvg: number;
    ratingCount: number;
    tripsCompleted: number;
    noShowCount: number;
    isFlagged: boolean;
  };
}

@Injectable()
export class TripsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
  ) {}

  async createTrip(userId: string, dto: CreateTripDto) {
    const maxSeats = Number(this.config.get<string>('MAX_SEATS_PER_TRIP', '4'));
    if (dto.seatsTotal > maxSeats) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'MAX_SEATS_EXCEEDED',
        message: `Maximum allowed seats per trip is ${maxSeats}`,
      });
    }

    const departAt = new Date(dto.departAt);
    if (Number.isNaN(departAt.getTime()) || departAt.getTime() < Date.now() - 5 * 60 * 1000) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'INVALID_DEPART_TIME',
        message: 'Departure time must be in the future',
      });
    }

    const creator = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!creator) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }

    if (dto.womenOnly && creator.gender !== 'female') {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'WOMEN_ONLY_RESTRICTED',
        message: 'Only users whose profile gender is set to female can post a women-only trip',
      });
    }

    // Rate limit: 10 trips per day per user
    const dailyLimit = Number(this.config.get<string>('TRIP_DAILY_CREATE_LIMIT', '10'));
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const createdToday = await this.prisma.trip.count({
      where: {
        creatorId: userId,
        createdAt: { gte: oneDayAgo },
      },
    });
    if (createdToday >= dailyLimit) {
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          code: 'TRIP_DAILY_LIMIT_REACHED',
          message: `You can post at most ${dailyLimit} trips per 24 hours`,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    await this.assertNoOverlappingActiveTrip(userId, departAt);

    const tripId = randomUUID();
    const bookerId = dto.canBook ? userId : null;

    await this.prisma.$transaction(async (tx) => {
      await tx.$executeRaw`
        INSERT INTO "trips" (
          "id", "creator_id",
          "pickup_label", "pickup_lat", "pickup_lng",
          "dest_label", "dest_lat", "dest_lng",
          "depart_at", "seats_total", "seats_taken",
          "estimated_fare_etb", "booker_id", "women_only", "notes", "status"
        ) VALUES (
          ${tripId}::uuid,
          ${userId}::uuid,
          ${dto.pickupLabel.trim()},
          ${dto.pickupLat},
          ${dto.pickupLng},
          ${dto.destLabel.trim()},
          ${dto.destLat},
          ${dto.destLng},
          ${departAt},
          ${dto.seatsTotal},
          1,
          ${dto.estimatedFareEtb ?? null},
          ${bookerId}::uuid,
          ${dto.womenOnly ?? false},
          ${dto.notes?.trim() ?? null},
          'open'::"TripStatus"
        )
      `;

      await tx.tripMember.create({
        data: {
          tripId,
          userId,
          role: 'creator',
          status: 'joined',
        },
      });

      await tx.message.create({
        data: {
          tripId,
          senderId: null,
          type: 'system',
          body: `${creator.fullName ?? 'Creator'} created the trip from ${dto.pickupLabel.trim()} to ${dto.destLabel.trim()}.`,
        },
      });
    });

    const [trip, matches] = await Promise.all([
      this.getTripById(userId, tripId),
      this.findMatchingTrips(
        userId,
        {
          pickupLat: dto.pickupLat,
          pickupLng: dto.pickupLng,
          destLat: dto.destLat,
          destLng: dto.destLng,
          departAt: departAt.toISOString(),
          womenOnly: dto.womenOnly,
          limit: 10,
        },
        tripId,
      ),
    ]);

    // Notify creators of matching open trips
    if (matches.length > 0) {
      const creatorIdsToNotify = matches.map((m) => m.creatorId).filter((cid) => cid !== userId);
      if (creatorIdsToNotify.length > 0) {
        await this.notifications.notifyUsers(creatorIdsToNotify, 'trip_match', {
          tripId,
          title: 'Matching ride posted',
          body: `Someone posted a ride from ${dto.pickupLabel.trim()} to ${dto.destLabel.trim()} near your route.`,
          actorId: userId,
          actorName: creator.fullName,
        });
      }
    }

    return {
      trip,
      suggestedMatches: matches,
    };
  }

  async searchTrips(viewerId: string, query: SearchTripsQueryDto): Promise<SearchTripResult[]> {
    return this.findMatchingTrips(viewerId, query);
  }

  async findNearbyTrips(
    viewerId: string,
    lat: number,
    lng: number,
    radiusM = 5000,
    limit = 20,
  ): Promise<SearchTripResult[]> {
    const viewer = await this.prisma.user.findUnique({
      where: { id: viewerId },
      select: { gender: true },
    });
    const viewerIsFemale = viewer?.gender === 'female';
    const now = new Date(Date.now() - 15 * 60 * 1000);

    const rows = await this.prisma.$queryRaw<RawSearchTripRow[]>`
      SELECT
        t.id::text,
        t.creator_id::text,
        t.pickup_label,
        t.pickup_lat,
        t.pickup_lng,
        t.dest_label,
        t.dest_lat,
        t.dest_lng,
        t.depart_at,
        t.seats_total,
        t.seats_taken,
        t.estimated_fare_etb,
        t.final_fare_etb,
        t.booker_id::text,
        t.women_only,
        t.notes,
        t.status,
        t.created_at,
        earth_distance(
          ll_to_earth(t.pickup_lat, t.pickup_lng),
          ll_to_earth(${lat}, ${lng})
        ) AS pickup_distance_m,
        0::double precision AS dest_distance_m,
        EXTRACT(EPOCH FROM (t.depart_at - NOW())) / 60.0 AS time_diff_minutes,
        u.full_name AS creator_full_name,
        u.gender AS creator_gender,
        u.avatar_url AS creator_avatar_url,
        u.rating_avg::text AS creator_rating_avg,
        u.rating_count AS creator_rating_count,
        u.trips_completed AS creator_trips_completed,
        u.no_show_count AS creator_no_show_count
      FROM "trips" t
      JOIN "users" u ON u.id = t.creator_id
      WHERE t.status = 'open'::"TripStatus"
        AND t.depart_at >= ${now}
        AND (t.seats_total - t.seats_taken) >= 1
        AND u.is_banned = false
        AND (t.women_only = false OR ${viewerIsFemale} = true)
        AND ll_to_earth(t.pickup_lat, t.pickup_lng) <@ earth_box(ll_to_earth(${lat}, ${lng}), ${radiusM})
        AND earth_distance(ll_to_earth(t.pickup_lat, t.pickup_lng), ll_to_earth(${lat}, ${lng})) <= ${radiusM}
        AND NOT EXISTS (
          SELECT 1 FROM "blocks" b
          WHERE (b.blocker_id = ${viewerId}::uuid AND b.blocked_id = t.creator_id)
             OR (b.blocker_id = t.creator_id AND b.blocked_id = ${viewerId}::uuid)
        )
      ORDER BY t.depart_at ASC, pickup_distance_m ASC
      LIMIT ${limit}
    `;

    return rows.map((row) => this.mapRawRowToResult(row));
  }

  async findMatchingTrips(
    viewerId: string,
    query: SearchTripsQueryDto,
    excludeTripId?: string,
  ): Promise<SearchTripResult[]> {
    const defaultPickupRadius = Number(this.config.get<string>('MATCH_PICKUP_RADIUS_M', '1000'));
    const defaultDestRadius = Number(this.config.get<string>('MATCH_DEST_RADIUS_M', '1500'));
    const defaultTimeWindow = Number(this.config.get<string>('MATCH_TIME_WINDOW_MINUTES', '30'));

    const pickupRadiusM = query.radius ?? defaultPickupRadius;
    const destRadiusM = query.radius ? Math.round(query.radius * 1.5) : defaultDestRadius;
    const timeWindowMinutes = query.timeWindowMinutes ?? defaultTimeWindow;
    const seatsNeeded = query.seats ?? 1;
    const limit = query.limit ?? 25;

    const requestedDepart = query.departAt
      ? new Date(query.departAt)
      : new Date(Date.now() + 60 * 60 * 1000);

    const minDepart = new Date(requestedDepart.getTime() - timeWindowMinutes * 60 * 1000);
    const maxDepart = new Date(requestedDepart.getTime() + timeWindowMinutes * 60 * 1000);

    const viewer = await this.prisma.user.findUnique({
      where: { id: viewerId },
      select: { gender: true },
    });
    const viewerIsFemale = viewer?.gender === 'female';

    if (query.womenOnly && !viewerIsFemale) {
      return [];
    }

    const excludeClause = excludeTripId
      ? Prisma.sql`AND t.id <> ${excludeTripId}::uuid`
      : Prisma.empty;

    const womenOnlyFilter = query.womenOnly
      ? Prisma.sql`AND t.women_only = true`
      : Prisma.sql`AND (t.women_only = false OR ${viewerIsFemale} = true)`;

    const rows = await this.prisma.$queryRaw<RawSearchTripRow[]>`
      SELECT
        t.id::text,
        t.creator_id::text,
        t.pickup_label,
        t.pickup_lat,
        t.pickup_lng,
        t.dest_label,
        t.dest_lat,
        t.dest_lng,
        t.depart_at,
        t.seats_total,
        t.seats_taken,
        t.estimated_fare_etb,
        t.final_fare_etb,
        t.booker_id::text,
        t.women_only,
        t.notes,
        t.status,
        t.created_at,
        earth_distance(
          ll_to_earth(t.pickup_lat, t.pickup_lng),
          ll_to_earth(${query.pickupLat}, ${query.pickupLng})
        ) AS pickup_distance_m,
        earth_distance(
          ll_to_earth(t.dest_lat, t.dest_lng),
          ll_to_earth(${query.destLat}, ${query.destLng})
        ) AS dest_distance_m,
        EXTRACT(EPOCH FROM (t.depart_at - ${requestedDepart})) / 60.0 AS time_diff_minutes,
        u.full_name AS creator_full_name,
        u.gender AS creator_gender,
        u.avatar_url AS creator_avatar_url,
        u.rating_avg::text AS creator_rating_avg,
        u.rating_count AS creator_rating_count,
        u.trips_completed AS creator_trips_completed,
        u.no_show_count AS creator_no_show_count
      FROM "trips" t
      JOIN "users" u ON u.id = t.creator_id
      WHERE t.status = 'open'::"TripStatus"
        AND t.depart_at BETWEEN ${minDepart} AND ${maxDepart}
        AND (t.seats_total - t.seats_taken) >= ${seatsNeeded}
        AND u.is_banned = false
        ${excludeClause}
        ${womenOnlyFilter}
        AND ll_to_earth(t.pickup_lat, t.pickup_lng) <@ earth_box(
          ll_to_earth(${query.pickupLat}, ${query.pickupLng}),
          ${pickupRadiusM}
        )
        AND earth_distance(
          ll_to_earth(t.pickup_lat, t.pickup_lng),
          ll_to_earth(${query.pickupLat}, ${query.pickupLng})
        ) <= ${pickupRadiusM}
        AND ll_to_earth(t.dest_lat, t.dest_lng) <@ earth_box(
          ll_to_earth(${query.destLat}, ${query.destLng}),
          ${destRadiusM}
        )
        AND earth_distance(
          ll_to_earth(t.dest_lat, t.dest_lng),
          ll_to_earth(${query.destLat}, ${query.destLng})
        ) <= ${destRadiusM}
        AND NOT EXISTS (
          SELECT 1 FROM "blocks" b
          WHERE (b.blocker_id = ${viewerId}::uuid AND b.blocked_id = t.creator_id)
             OR (b.blocker_id = t.creator_id AND b.blocked_id = ${viewerId}::uuid)
        )
      ORDER BY
        (
          earth_distance(
            ll_to_earth(t.pickup_lat, t.pickup_lng),
            ll_to_earth(${query.pickupLat}, ${query.pickupLng})
          )
          + earth_distance(
            ll_to_earth(t.dest_lat, t.dest_lng),
            ll_to_earth(${query.destLat}, ${query.destLng})
          )
          + ABS(EXTRACT(EPOCH FROM (t.depart_at - ${requestedDepart})) / 60.0) * 20.0
        ) ASC
      LIMIT ${limit}
    `;

    return rows.map((row) => this.mapRawRowToResult(row));
  }

  async getSuggestedMatchesForTrip(viewerId: string, tripId: string): Promise<SearchTripResult[]> {
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }

    return this.findMatchingTrips(
      viewerId,
      {
        pickupLat: trip.pickupLat,
        pickupLng: trip.pickupLng,
        destLat: trip.destLat,
        destLng: trip.destLng,
        departAt: trip.departAt.toISOString(),
        womenOnly: trip.womenOnly,
        limit: 10,
      },
      trip.id,
    );
  }

  async getMyTrips(userId: string, filter: 'upcoming' | 'past' = 'upcoming') {
    const statuses: TripStatus[] =
      filter === 'past' ? ['completed', 'cancelled'] : ['open', 'full', 'booked'];

    const trips = await this.prisma.trip.findMany({
      where: {
        status: { in: statuses },
        members: {
          some: {
            userId,
            status: filter === 'past' ? { in: ['joined', 'no_show'] } : 'joined',
          },
        },
      },
      include: {
        creator: true,
        members: {
          where: { status: { in: ['joined', 'requested'] } },
          include: { user: true },
        },
      },
      orderBy: { departAt: filter === 'past' ? 'desc' : 'asc' },
    });

    return trips.map((trip) => this.formatTripDetail(trip, userId));
  }

  async getMyRequests(userId: string) {
    const [outgoing, incoming] = await Promise.all([
      this.prisma.tripMember.findMany({
        where: {
          userId,
          status: 'requested',
          trip: { status: { in: ['open', 'full'] } },
        },
        include: {
          trip: {
            include: {
              creator: true,
              members: {
                where: { status: 'joined' },
                include: { user: true },
              },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.tripMember.findMany({
        where: {
          status: 'requested',
          trip: {
            creatorId: userId,
            status: { in: ['open', 'full'] },
          },
        },
        include: {
          user: true,
          trip: true,
        },
        orderBy: { createdAt: 'asc' },
      }),
    ]);

    return {
      outgoing: outgoing.map((m) => ({
        requestId: m.id,
        requestedAt: m.createdAt,
        trip: this.formatTripDetail(m.trip, userId),
      })),
      incoming: incoming.map((m) => ({
        requestId: m.id,
        tripId: m.tripId,
        pickupLabel: m.trip.pickupLabel,
        destLabel: m.trip.destLabel,
        departAt: m.trip.departAt,
        requestedAt: m.createdAt,
        requester: {
          id: m.user.id,
          fullName: m.user.fullName,
          gender: m.user.gender,
          avatarUrl: m.user.avatarUrl,
          ratingAvg: Number(m.user.ratingAvg),
          ratingCount: m.user.ratingCount,
          tripsCompleted: m.user.tripsCompleted,
          noShowCount: m.user.noShowCount,
          isFlagged: isUserFlagged(m.user),
        },
      })),
    };
  }

  async getTripById(viewerId: string, tripId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        creator: true,
        members: {
          include: { user: true },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }

    const blockExists = await this.prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: viewerId, blockedId: trip.creatorId },
          { blockerId: trip.creatorId, blockedId: viewerId },
        ],
      },
    });
    if (blockExists) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'BLOCKED_USER',
        message: 'This trip is not accessible due to a user block',
      });
    }

    return this.formatTripDetail(trip, viewerId);
  }

  async updateTrip(userId: string, tripId: string, dto: UpdateTripDto) {
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.creatorId !== userId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'CREATOR_ONLY',
        message: 'Only the trip creator can update this trip',
      });
    }
    if (trip.status !== 'open' && trip.status !== 'full') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_NOT_EDITABLE',
        message: 'Trip can only be edited while open or full',
      });
    }

    const nextSeatsTotal = dto.seatsTotal ?? trip.seatsTotal;
    if (nextSeatsTotal < trip.seatsTaken) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'SEATS_BELOW_TAKEN',
        message: `Total seats cannot be less than currently taken seats (${trip.seatsTaken})`,
      });
    }

    const maxSeats = Number(this.config.get<string>('MAX_SEATS_PER_TRIP', '4'));
    if (nextSeatsTotal > maxSeats) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'MAX_SEATS_EXCEEDED',
        message: `Maximum allowed seats per trip is ${maxSeats}`,
      });
    }

    const nextStatus = nextStatusAfterSeatChange(trip.status, trip.seatsTaken, nextSeatsTotal);
    const nextPickupLat = dto.pickupLat ?? trip.pickupLat;
    const nextPickupLng = dto.pickupLng ?? trip.pickupLng;
    const nextDestLat = dto.destLat ?? trip.destLat;
    const nextDestLng = dto.destLng ?? trip.destLng;
    const nextDepartAt = dto.departAt ? new Date(dto.departAt) : trip.departAt;

    await this.prisma.$executeRaw`
      UPDATE "trips"
      SET
        "pickup_label" = ${dto.pickupLabel?.trim() ?? trip.pickupLabel},
        "pickup_lat" = ${nextPickupLat},
        "pickup_lng" = ${nextPickupLng},
        "dest_label" = ${dto.destLabel?.trim() ?? trip.destLabel},
        "dest_lat" = ${nextDestLat},
        "dest_lng" = ${nextDestLng},
        "depart_at" = ${nextDepartAt},
        "seats_total" = ${nextSeatsTotal},
        "estimated_fare_etb" = ${dto.estimatedFareEtb !== undefined ? dto.estimatedFareEtb : trip.estimatedFareEtb},
        "notes" = ${dto.notes !== undefined ? dto.notes.trim() : trip.notes},
        "women_only" = ${dto.womenOnly !== undefined ? dto.womenOnly : trip.womenOnly},
        "status" = ${nextStatus}::"TripStatus",
        "updated_at" = NOW()
      WHERE "id" = ${tripId}::uuid
    `;

    return this.getTripById(userId, tripId);
  }

  async cancelTrip(userId: string, tripId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        members: {
          where: { status: { in: ['joined', 'requested'] } },
        },
      },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.creatorId !== userId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'CREATOR_ONLY',
        message: 'Only the trip creator can cancel this trip',
      });
    }

    assertValidTripTransition(trip.status, 'cancelled');

    await this.prisma.$transaction(async (tx) => {
      await tx.trip.update({
        where: { id: tripId },
        data: { status: 'cancelled' },
      });
      await tx.message.create({
        data: {
          tripId,
          senderId: null,
          type: 'system',
          body: 'This trip has been cancelled by the creator. Chat is now read-only.',
        },
      });
    });

    const otherMemberIds = trip.members.map((m) => m.userId).filter((id) => id !== userId);

    if (otherMemberIds.length > 0) {
      await this.notifications.notifyUsers(otherMemberIds, 'trip_cancelled', {
        tripId,
        title: 'Trip cancelled',
        body: `The trip from ${trip.pickupLabel} to ${trip.destLabel} was cancelled.`,
        actorId: userId,
      });
    }

    return this.getTripById(userId, tripId);
  }

  async assertNoOverlappingActiveTrip(
    userId: string,
    departAt: Date,
    excludeTripId?: string,
  ): Promise<void> {
    const existing = await this.prisma.tripMember.findMany({
      where: {
        userId,
        status: 'joined',
        trip: {
          status: { in: ['open', 'full', 'booked'] },
          ...(excludeTripId ? { id: { not: excludeTripId } } : {}),
        },
      },
      include: {
        trip: { select: { id: true, departAt: true, pickupLabel: true, destLabel: true } },
      },
    });

    const overlap = existing.find((m) => doDepartureTimesOverlap(m.trip.departAt, departAt, 2));
    if (overlap) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'OVERLAPPING_TRIP',
        message: 'You already have an active trip departing within 2 hours of this time',
      });
    }
  }

  formatTripDetail(
    trip: Prisma.TripGetPayload<{
      include: { creator: true; members: { include: { user: true } } };
    }>,
    viewerId: string,
  ) {
    const viewerMembership = trip.members.find((m) => m.userId === viewerId);
    const viewerIsAcceptedMember =
      trip.creatorId === viewerId || viewerMembership?.status === 'joined';

    return {
      id: trip.id,
      creatorId: trip.creatorId,
      pickupLabel: trip.pickupLabel,
      pickupLat: trip.pickupLat,
      pickupLng: trip.pickupLng,
      destLabel: trip.destLabel,
      destLat: trip.destLat,
      destLng: trip.destLng,
      departAt: trip.departAt,
      seatsTotal: trip.seatsTotal,
      seatsTaken: trip.seatsTaken,
      seatsAvailable: Math.max(0, trip.seatsTotal - trip.seatsTaken),
      estimatedFareEtb: trip.estimatedFareEtb,
      finalFareEtb: trip.finalFareEtb,
      bookerId: trip.bookerId,
      womenOnly: trip.womenOnly,
      notes: trip.notes,
      status: trip.status,
      createdAt: trip.createdAt,
      updatedAt: trip.updatedAt,
      myMembershipStatus: viewerMembership?.status ?? null,
      myRole: viewerMembership?.role ?? null,
      creator: {
        id: trip.creator.id,
        fullName: trip.creator.fullName,
        gender: trip.creator.gender,
        avatarUrl: trip.creator.avatarUrl,
        ratingAvg: Number(trip.creator.ratingAvg),
        ratingCount: trip.creator.ratingCount,
        tripsCompleted: trip.creator.tripsCompleted,
        noShowCount: trip.creator.noShowCount,
        isFlagged: isUserFlagged(trip.creator),
        phone: viewerIsAcceptedMember ? trip.creator.phone : maskPhoneNumber(trip.creator.phone),
      },
      members: trip.members.map((m) => ({
        id: m.id,
        userId: m.userId,
        role: m.role,
        status: m.status,
        shareEtb: m.shareEtb,
        shareConfirmed: m.shareConfirmed,
        paymentStatus: m.paymentStatus,
        user: {
          id: m.user.id,
          fullName: m.user.fullName,
          gender: m.user.gender,
          avatarUrl: m.user.avatarUrl,
          ratingAvg: Number(m.user.ratingAvg),
          ratingCount: m.user.ratingCount,
          tripsCompleted: m.user.tripsCompleted,
          noShowCount: m.user.noShowCount,
          isFlagged: isUserFlagged(m.user),
          phone: viewerIsAcceptedMember ? m.user.phone : maskPhoneNumber(m.user.phone),
          phoneVisible: viewerIsAcceptedMember,
        },
      })),
    };
  }

  private mapRawRowToResult(row: RawSearchTripRow): SearchTripResult {
    const ratingAvg = Number(row.creator_rating_avg);
    const pickupDistanceM = Math.round(Number(row.pickup_distance_m));
    const destDistanceM = Math.round(Number(row.dest_distance_m));
    const timeDiffMinutes = Math.round(Number(row.time_diff_minutes));

    return {
      id: row.id,
      creatorId: row.creator_id,
      pickupLabel: row.pickup_label,
      pickupLat: row.pickup_lat,
      pickupLng: row.pickup_lng,
      destLabel: row.dest_label,
      destLat: row.dest_lat,
      destLng: row.dest_lng,
      departAt: new Date(row.depart_at).toISOString(),
      seatsTotal: row.seats_total,
      seatsTaken: row.seats_taken,
      seatsAvailable: Math.max(0, row.seats_total - row.seats_taken),
      estimatedFareEtb: row.estimated_fare_etb,
      finalFareEtb: row.final_fare_etb,
      bookerId: row.booker_id,
      womenOnly: row.women_only,
      notes: row.notes,
      status: row.status,
      pickupDistanceM,
      destDistanceM,
      timeDiffMinutes,
      matchScore: computeMatchScore(pickupDistanceM, destDistanceM, timeDiffMinutes),
      creator: {
        id: row.creator_id,
        fullName: row.creator_full_name,
        gender: row.creator_gender,
        avatarUrl: row.creator_avatar_url,
        ratingAvg,
        ratingCount: row.creator_rating_count,
        tripsCompleted: row.creator_trips_completed,
        noShowCount: row.creator_no_show_count,
        isFlagged:
          (row.creator_rating_count >= 5 && ratingAvg < 3.0) || row.creator_no_show_count >= 3,
      },
    };
  }
}
