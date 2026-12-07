import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChatGateway } from '../chat/chat.gateway';
import { ChatService } from '../chat/chat.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { assertValidTripTransition, canBookTrip } from '../trips/trip-state-machine';
import { TripsService } from '../trips/trips.service';
import { BookRideDetailsDto } from './dto/fare.dto';
import { calculateFareSplit } from './fare-split.util';

@Injectable()
export class FareService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tripsService: TripsService,
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
    private readonly notifications: NotificationsService,
  ) {}

  async claimBookerRole(userId: string, tripId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { members: { include: { user: true } } },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.status !== 'open' && trip.status !== 'full') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_NOT_OPEN',
        message: `Cannot claim booker role when trip is ${trip.status}`,
      });
    }

    const member = trip.members.find((m) => m.userId === userId && m.status === 'joined');
    if (!member) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'JOINED_MEMBER_ONLY',
        message: 'Only joined trip members can volunteer to book',
      });
    }

    if (trip.bookerId && trip.bookerId !== userId) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'BOOKER_ALREADY_ASSIGNED',
        message: 'Another member has already volunteered as booker',
      });
    }

    if (trip.bookerId === userId) {
      return this.tripsService.getTripById(userId, tripId);
    }

    await this.prisma.trip.update({
      where: { id: tripId },
      data: { bookerId: userId },
    });

    const sysMsg = await this.chatService.createSystemMessage(
      tripId,
      `${member.user.fullName ?? 'A member'} volunteered to book the ride.`,
    );
    this.chatGateway.emitNewMessage(tripId, sysMsg);
    this.chatGateway.emitTripUpdated(tripId, 'booker_assigned');

    return this.tripsService.getTripById(userId, tripId);
  }

  async setFare(userId: string, tripId: string, finalFareEtb: number) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { members: { where: { status: 'joined' }, include: { user: true } } },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.status !== 'open' && trip.status !== 'full') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'FARE_LOCKED',
        message: `Cannot edit fare when trip is ${trip.status}`,
      });
    }
    if (trip.bookerId !== userId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'BOOKER_ONLY',
        message: 'Only the booker can enter or update the fare',
      });
    }

    const joinedIds = trip.members.map((m) => m.userId);
    const split = calculateFareSplit(finalFareEtb, joinedIds, userId);

    await this.prisma.$transaction(async (tx) => {
      await tx.trip.update({
        where: { id: tripId },
        data: { finalFareEtb },
      });

      for (const share of split.shares) {
        await tx.tripMember.update({
          where: { tripId_userId: { tripId, userId: share.userId } },
          data: {
            shareEtb: share.shareEtb,
            shareConfirmed: false,
            paymentStatus: 'pending',
          },
        });
      }
    });

    const sysMsg = await this.chatService.createSystemMessage(
      tripId,
      `Fare set to ${finalFareEtb} ETB (${split.perRiderShareEtb} ETB per rider; booker share ${split.bookerShareEtb} ETB). Please confirm your share.`,
    );
    this.chatGateway.emitNewMessage(tripId, sysMsg);
    this.chatGateway.emitTripUpdated(tripId, 'fare_set');

    const otherMemberIds = joinedIds.filter((id) => id !== userId);
    if (otherMemberIds.length > 0) {
      await this.notifications.notifyUsers(otherMemberIds, 'fare_updated', {
        tripId,
        title: 'Confirm your fare share',
        body: `Ride fare is ${finalFareEtb} ETB. Your share is ${split.perRiderShareEtb} ETB. Tap to confirm.`,
        actorId: userId,
      });
    }

    return {
      trip: await this.tripsService.getTripById(userId, tripId),
      breakdown: split,
    };
  }

  async confirmShare(userId: string, tripId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { members: { include: { user: true } } },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.status !== 'open' && trip.status !== 'full') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_NOT_OPEN',
        message: `Cannot confirm share when trip is ${trip.status}`,
      });
    }
    if (trip.finalFareEtb === null) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'FARE_NOT_SET',
        message: 'Booker must enter the fare before shares can be confirmed',
      });
    }

    const member = trip.members.find((m) => m.userId === userId && m.status === 'joined');
    if (!member) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'JOINED_MEMBER_ONLY',
        message: 'Only joined members can confirm their share',
      });
    }

    if (!member.shareConfirmed) {
      await this.prisma.tripMember.update({
        where: { id: member.id },
        data: { shareConfirmed: true },
      });

      const sysMsg = await this.chatService.createSystemMessage(
        tripId,
        `${member.user.fullName ?? 'A member'} confirmed their share (${member.shareEtb ?? 0} ETB).`,
      );
      this.chatGateway.emitNewMessage(tripId, sysMsg);
      this.chatGateway.emitTripUpdated(tripId, 'share_confirmed');
    }

    return this.tripsService.getTripById(userId, tripId);
  }

  async markBooked(userId: string, tripId: string, details?: BookRideDetailsDto) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { members: { where: { status: 'joined' } } },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.bookerId !== userId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'BOOKER_ONLY',
        message: 'Only the booker can mark this trip as booked',
      });
    }
    if (trip.members.length < 2) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'MIN_MEMBERS_REQUIRED',
        message: 'At least 2 joined riders are required to book a shared ride',
      });
    }

    const allConfirmed = trip.members.every((m) => m.shareConfirmed);
    const check = canBookTrip(trip.status, allConfirmed, trip.finalFareEtb !== null);
    if (!check.ok) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CANNOT_BOOK_TRIP',
        message: check.reason ?? 'Trip cannot be marked booked',
      });
    }

    assertValidTripTransition(trip.status, 'booked');

    const rideApp = details?.rideApp?.trim() || null;
    const carModel = details?.carModel?.trim() || null;
    const carColor = details?.carColor?.trim() || null;
    const plateNumber = details?.plateNumber?.trim() || null;

    await this.prisma.$transaction(async (tx) => {
      await tx.trip.update({
        where: { id: tripId },
        data: {
          status: 'booked',
          ...(rideApp ? { rideApp } : {}),
          ...(carModel ? { carModel } : {}),
          ...(carColor ? { carColor } : {}),
          ...(plateNumber ? { plateNumber } : {}),
        },
      });

      await tx.tripMember.update({
        where: { tripId_userId: { tripId, userId } },
        data: { paymentStatus: 'paid' },
      });
    });

    const summaryParts = [
      rideApp,
      [carColor, carModel].filter(Boolean).join(' ') || null,
      plateNumber ? `Plate ${plateNumber}` : null,
    ].filter(Boolean);

    const sysMsg = await this.chatService.createSystemMessage(
      tripId,
      summaryParts.length > 0
        ? `Ride is marked Booked (${summaryParts.join(' · ')})! Meet at the pickup point on time.`
        : 'Ride is marked Booked! Meet at the pickup point on time.',
    );
    this.chatGateway.emitNewMessage(tripId, sysMsg);
    this.chatGateway.emitTripUpdated(tripId, 'trip_booked');

    const otherMemberIds = trip.members.map((m) => m.userId).filter((id) => id !== userId);
    if (otherMemberIds.length > 0) {
      await this.notifications.notifyUsers(otherMemberIds, 'trip_booked', {
        tripId,
        title: 'Ride booked!',
        body:
          summaryParts.length > 0
            ? `${summaryParts.join(' · ')} — ${trip.pickupLabel} → ${trip.destLabel}`
            : `Your shared ride (${trip.pickupLabel} → ${trip.destLabel}) has been booked.`,
        actorId: userId,
      });
    }

    return this.tripsService.getTripById(userId, tripId);
  }

  async updateRideDetails(userId: string, tripId: string, details: BookRideDetailsDto) {
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.bookerId !== userId && trip.creatorId !== userId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'CREATOR_OR_BOOKER_ONLY',
        message: 'Only the booker or creator can update ride details',
      });
    }
    if (trip.status !== 'booked') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_NOT_BOOKED',
        message: 'Ride details can only be updated while the trip is booked',
      });
    }

    const rideApp = details.rideApp !== undefined ? details.rideApp.trim() || null : trip.rideApp;
    const carModel =
      details.carModel !== undefined ? details.carModel.trim() || null : trip.carModel;
    const carColor =
      details.carColor !== undefined ? details.carColor.trim() || null : trip.carColor;
    const plateNumber =
      details.plateNumber !== undefined ? details.plateNumber.trim() || null : trip.plateNumber;

    await this.prisma.trip.update({
      where: { id: tripId },
      data: { rideApp, carModel, carColor, plateNumber },
    });

    const summaryParts = [
      rideApp,
      [carColor, carModel].filter(Boolean).join(' ') || null,
      plateNumber ? `Plate ${plateNumber}` : null,
    ].filter(Boolean);

    if (summaryParts.length > 0) {
      const sysMsg = await this.chatService.createSystemMessage(
        tripId,
        `Vehicle details updated: ${summaryParts.join(' · ')}`,
      );
      this.chatGateway.emitNewMessage(tripId, sysMsg);
    }
    this.chatGateway.emitTripUpdated(tripId, 'ride_details_updated');

    return this.tripsService.getTripById(userId, tripId);
  }

  async markMemberPaid(
    bookerUserId: string,
    tripId: string,
    targetUserId: string,
    paymentMethod?: 'cash' | 'mobile_money',
  ) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { members: { include: { user: true } } },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.bookerId !== bookerUserId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'BOOKER_ONLY',
        message: 'Only the booker can mark members as paid',
      });
    }
    if (trip.status !== 'booked' && trip.status !== 'completed') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_NOT_BOOKED',
        message: 'Payments can only be recorded after the trip is booked',
      });
    }

    const target = trip.members.find((m) => m.userId === targetUserId && m.status === 'joined');
    if (!target) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'NOT_A_JOINED_MEMBER',
        message: 'Target user is not a joined member of this trip',
      });
    }

    await this.prisma.tripMember.update({
      where: { id: target.id },
      data: {
        paymentStatus: 'paid',
        ...(paymentMethod ? { paymentMethod } : {}),
      },
    });

    const methodText =
      paymentMethod === 'mobile_money'
        ? ' (Mobile money)'
        : paymentMethod === 'cash'
          ? ' (Cash)'
          : '';
    const sysMsg = await this.chatService.createSystemMessage(
      tripId,
      `${target.user.fullName ?? 'Member'} was marked as Paid${methodText}.`,
    );
    this.chatGateway.emitNewMessage(tripId, sysMsg);
    this.chatGateway.emitTripUpdated(tripId, 'member_paid');

    return this.tripsService.getTripById(bookerUserId, tripId);
  }

  async markMemberNoShow(actorId: string, tripId: string, targetUserId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { members: { include: { user: true } } },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.creatorId !== actorId && trip.bookerId !== actorId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'CREATOR_OR_BOOKER_ONLY',
        message: 'Only the creator or booker can mark a no-show',
      });
    }
    if (actorId === targetUserId) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CANNOT_MARK_SELF_NO_SHOW',
        message: 'You cannot mark yourself as no-show',
      });
    }
    if (trip.status !== 'booked' && trip.status !== 'completed') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_NOT_BOOKED',
        message: 'No-show can only be marked once trip is booked',
      });
    }

    const target = trip.members.find((m) => m.userId === targetUserId && m.status === 'joined');
    if (!target) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'NOT_A_JOINED_MEMBER',
        message: 'Target user is not an active member',
      });
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.tripMember.update({
        where: { id: target.id },
        data: { status: 'no_show' },
      });
      await tx.user.update({
        where: { id: targetUserId },
        data: { noShowCount: { increment: 1 } },
      });
    });

    const sysMsg = await this.chatService.createSystemMessage(
      tripId,
      `${target.user.fullName ?? 'Member'} was marked as a no-show.`,
    );
    this.chatGateway.emitNewMessage(tripId, sysMsg);
    this.chatGateway.emitTripUpdated(tripId, 'member_no_show');

    return this.tripsService.getTripById(actorId, tripId);
  }

  async completeTrip(userId: string, tripId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { members: { where: { status: 'joined' } } },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.creatorId !== userId && trip.bookerId !== userId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'CREATOR_OR_BOOKER_ONLY',
        message: 'Only the trip creator or booker can mark the trip completed',
      });
    }

    assertValidTripTransition(trip.status, 'completed');

    const joinedUserIds = trip.members.map((m) => m.userId);

    await this.prisma.$transaction(async (tx) => {
      await tx.trip.update({
        where: { id: tripId },
        data: { status: 'completed' },
      });

      if (joinedUserIds.length > 0) {
        await tx.user.updateMany({
          where: { id: { in: joinedUserIds } },
          data: { tripsCompleted: { increment: 1 } },
        });
      }
    });

    const sysMsg = await this.chatService.createSystemMessage(
      tripId,
      'Trip completed! Please rate your fellow riders.',
    );
    this.chatGateway.emitNewMessage(tripId, sysMsg);
    this.chatGateway.emitTripUpdated(tripId, 'trip_completed');

    if (joinedUserIds.length > 0) {
      await this.notifications.notifyUsers(joinedUserIds, 'rate_prompt', {
        tripId,
        title: 'How was your ride?',
        body: `Tap to rate your ride mates for ${trip.pickupLabel} → ${trip.destLabel}.`,
      });
    }

    return this.tripsService.getTripById(userId, tripId);
  }
}
