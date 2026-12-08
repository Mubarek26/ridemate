import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ChatGateway } from '../chat/chat.gateway';
import { ChatService } from '../chat/chat.service';
import { calculateFareSplit } from '../fare/fare-split.util';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';
import { canAcceptNewMembers, nextStatusAfterSeatChange } from '../trips/trip-state-machine';
import { TripsService } from '../trips/trips.service';

@Injectable()
export class MembersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tripsService: TripsService,
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
    private readonly notifications: NotificationsService,
  ) {}

  async requestJoin(userId: string, tripId: string) {
    const [trip, user] = await Promise.all([
      this.prisma.trip.findUnique({
        where: { id: tripId },
        include: {
          members: { where: { status: 'joined' }, select: { userId: true } },
        },
      }),
      this.prisma.user.findUnique({ where: { id: userId } }),
    ]);

    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (!user) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'USER_NOT_FOUND',
        message: 'User not found',
      });
    }
    if (trip.creatorId === userId) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CREATOR_ALREADY_IN_TRIP',
        message: 'You are the creator of this trip',
      });
    }
    if (!canAcceptNewMembers(trip.status) || trip.seatsTaken >= trip.seatsTotal) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_NOT_OPEN',
        message: 'This trip is not open for new join requests',
      });
    }
    if (trip.womenOnly && user.gender !== 'female') {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'WOMEN_ONLY_TRIP',
        message: 'This trip is restricted to women riders',
      });
    }

    const joinedUserIds = trip.members.map((m) => m.userId);
    const blockExists = await this.prisma.block.findFirst({
      where: {
        OR: [
          { blockerId: userId, blockedId: { in: [trip.creatorId, ...joinedUserIds] } },
          { blockerId: { in: [trip.creatorId, ...joinedUserIds] }, blockedId: userId },
        ],
      },
    });
    if (blockExists) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'BLOCKED_USER',
        message: 'Cannot request to join this trip due to a user block',
      });
    }

    const existing = await this.prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId } },
    });

    if (existing) {
      if (existing.status === 'joined') {
        throw new BadRequestException({
          statusCode: 400,
          code: 'ALREADY_JOINED',
          message: 'You are already a member of this trip',
        });
      }
      if (existing.status === 'requested') {
        throw new BadRequestException({
          statusCode: 400,
          code: 'ALREADY_REQUESTED',
          message: 'You have already requested to join this trip',
        });
      }
      if (existing.status === 'rejected' || existing.status === 'removed') {
        throw new ForbiddenException({
          statusCode: 403,
          code: 'REQUEST_NOT_ALLOWED',
          message: 'You cannot request to join this trip again',
        });
      }
      await this.prisma.tripMember.update({
        where: { id: existing.id },
        data: {
          status: 'requested',
          shareEtb: null,
          shareConfirmed: false,
          paymentStatus: 'pending',
        },
      });
    } else {
      await this.prisma.tripMember.create({
        data: {
          tripId,
          userId,
          role: 'member',
          status: 'requested',
        },
      });
    }

    await this.notifications.notifyUser(trip.creatorId, 'join_request', {
      tripId,
      title: 'New join request',
      body: `${user.fullName ?? 'A rider'} wants to join your ride from ${trip.pickupLabel} to ${trip.destLabel}.`,
      actorId: userId,
      actorName: user.fullName,
    });

    return { success: true, status: 'requested' };
  }

  async acceptMember(creatorId: string, tripId: string, targetUserId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        members: { include: { user: true } },
      },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.creatorId !== creatorId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'CREATOR_ONLY',
        message: 'Only the trip creator can accept requests',
      });
    }
    if (!canAcceptNewMembers(trip.status) || trip.seatsTaken >= trip.seatsTotal) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_FULL_OR_CLOSED',
        message: 'Trip cannot accept more members',
      });
    }

    const targetMember = trip.members.find((m) => m.userId === targetUserId);
    if (!targetMember || targetMember.status !== 'requested') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'NO_PENDING_REQUEST',
        message: 'User does not have a pending join request for this trip',
      });
    }

    const newSeatsTaken = trip.seatsTaken + 1;
    const nextStatus = nextStatusAfterSeatChange(trip.status, newSeatsTaken, trip.seatsTotal);
    const joinedIdsAfterAccept = [
      ...trip.members.filter((m) => m.status === 'joined').map((m) => m.userId),
      targetUserId,
    ];

    const fareWasSet = trip.finalFareEtb !== null && trip.bookerId !== null;

    await this.prisma.$transaction(async (tx) => {
      await tx.tripMember.update({
        where: { id: targetMember.id },
        data: { status: 'joined', shareConfirmed: false },
      });

      await tx.trip.update({
        where: { id: tripId },
        data: {
          seatsTaken: newSeatsTaken,
          status: nextStatus,
        },
      });

      // Rule: Changing the member list resets all share_confirmed flags
      await tx.tripMember.updateMany({
        where: { tripId, status: 'joined' },
        data: { shareConfirmed: false },
      });

      if (fareWasSet && trip.finalFareEtb && trip.bookerId) {
        const split = calculateFareSplit(trip.finalFareEtb, joinedIdsAfterAccept, trip.bookerId);
        for (const share of split.shares) {
          await tx.tripMember.update({
            where: { tripId_userId: { tripId, userId: share.userId } },
            data: { shareEtb: share.shareEtb, shareConfirmed: false },
          });
        }
      }
    });

    const sysMsg = await this.chatService.createSystemMessage(
      tripId,
      `${targetMember.user.fullName ?? 'A member'} joined the trip.${
        fareWasSet ? ' Fare shares were recalculated; please confirm your share.' : ''
      }`,
    );

    this.chatGateway.emitNewMessage(tripId, sysMsg);
    this.chatGateway.emitMemberJoined(tripId, {
      userId: targetUserId,
      fullName: targetMember.user.fullName,
    });
    this.chatGateway.emitTripUpdated(tripId, 'member_accepted');

    const targetName = targetMember.user.fullName ?? 'A new rider';
    await this.notifications.notifyUser(targetUserId, 'request_accepted', {
      tripId,
      title: 'Join request accepted',
      body: fareWasSet
        ? `You are in! Fare shares were updated for ${trip.pickupLabel} → ${trip.destLabel}. Tap to confirm your share.`
        : `You are in! Tap to open the chat for ${trip.pickupLabel} → ${trip.destLabel}.`,
      actorId: creatorId,
    });

    const otherExistingMemberIds = joinedIdsAfterAccept.filter(
      (id) => id !== creatorId && id !== targetUserId,
    );
    if (otherExistingMemberIds.length > 0) {
      if (fareWasSet) {
        await this.notifications.notifyUsers(otherExistingMemberIds, 'fare_updated', {
          tripId,
          title: 'Confirm your updated share',
          body: `${targetName} joined the trip, so fare shares changed. Please confirm your share.`,
          actorId: targetUserId,
          actorName: targetMember.user.fullName,
        });
      } else {
        await this.notifications.notifyUsers(otherExistingMemberIds, 'member_joined', {
          tripId,
          title: 'New rider joined',
          body: `${targetName} joined your shared trip (${trip.pickupLabel} → ${trip.destLabel}).`,
          actorId: targetUserId,
          actorName: targetMember.user.fullName,
        });
      }
    }

    return this.tripsService.getTripById(creatorId, tripId);
  }

  async rejectMember(creatorId: string, tripId: string, targetUserId: string) {
    const trip = await this.prisma.trip.findUnique({ where: { id: tripId } });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }
    if (trip.creatorId !== creatorId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'CREATOR_ONLY',
        message: 'Only the trip creator can reject requests',
      });
    }

    const member = await this.prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId: targetUserId } },
    });
    if (!member || member.status !== 'requested') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'NO_PENDING_REQUEST',
        message: 'User does not have a pending join request',
      });
    }

    await this.prisma.tripMember.update({
      where: { id: member.id },
      data: { status: 'rejected' },
    });

    await this.notifications.notifyUser(targetUserId, 'request_rejected', {
      tripId,
      title: 'Join request declined',
      body: `Your request to join ${trip.pickupLabel} → ${trip.destLabel} was declined.`,
      actorId: creatorId,
    });

    return { success: true };
  }

  async removeMember(creatorId: string, tripId: string, targetUserId: string) {
    if (creatorId === targetUserId) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CANNOT_REMOVE_SELF',
        message: 'Creator cannot remove themselves; cancel the trip instead',
      });
    }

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
    if (trip.creatorId !== creatorId) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'CREATOR_ONLY',
        message: 'Only the trip creator can remove members',
      });
    }
    if (trip.status === 'completed' || trip.status === 'cancelled') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_CLOSED',
        message: `Cannot remove members when trip is ${trip.status}`,
      });
    }

    const target = trip.members.find((m) => m.userId === targetUserId && m.status === 'joined');
    if (!target) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'NOT_A_JOINED_MEMBER',
        message: 'User is not an active member of this trip',
      });
    }

    await this.detachJoinedMember(trip, targetUserId, target.user.fullName, 'removed', creatorId);
    return this.tripsService.getTripById(creatorId, tripId);
  }

  async leaveTrip(userId: string, tripId: string) {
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
    if (trip.creatorId === userId) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'CREATOR_CANNOT_LEAVE',
        message: 'Trip creator cannot leave; cancel the trip instead',
      });
    }

    const member = trip.members.find((m) => m.userId === userId);
    if (!member || (member.status !== 'joined' && member.status !== 'requested')) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'NOT_IN_TRIP',
        message: 'You are not part of this trip',
      });
    }

    if (member.status === 'requested') {
      await this.prisma.tripMember.update({
        where: { id: member.id },
        data: { status: 'left' },
      });
      return { success: true };
    }

    if (trip.status === 'completed' || trip.status === 'cancelled') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_CLOSED',
        message: `Cannot leave a ${trip.status} trip`,
      });
    }

    await this.detachJoinedMember(trip, userId, member.user.fullName, 'left', userId);
    return { success: true };
  }

  private async detachJoinedMember(
    trip: {
      id: string;
      pickupLabel: string;
      destLabel: string;
      status: 'open' | 'full' | 'booked' | 'completed' | 'cancelled';
      seatsTaken: number;
      seatsTotal: number;
      bookerId: string | null;
      finalFareEtb: number | null;
      members: Array<{ userId: string; status: string }>;
    },
    departingUserId: string,
    departingName: string | null,
    reason: 'left' | 'removed',
    actorId: string,
  ) {
    const newSeatsTaken = Math.max(1, trip.seatsTaken - 1);
    const nextStatus = nextStatusAfterSeatChange(trip.status, newSeatsTaken, trip.seatsTotal);
    const remainingJoinedIds = trip.members
      .filter((m) => m.status === 'joined' && m.userId !== departingUserId)
      .map((m) => m.userId);
    const bookerDeparted = trip.bookerId === departingUserId;
    const fareRemainsActive =
      !bookerDeparted && trip.finalFareEtb !== null && trip.bookerId !== null;

    await this.prisma.$transaction(async (tx) => {
      await tx.tripMember.update({
        where: { tripId_userId: { tripId: trip.id, userId: departingUserId } },
        data: {
          status: reason,
          shareEtb: null,
          shareConfirmed: false,
        },
      });

      await tx.trip.update({
        where: { id: trip.id },
        data: {
          seatsTaken: newSeatsTaken,
          status: nextStatus,
          ...(bookerDeparted ? { bookerId: null, finalFareEtb: null } : {}),
        },
      });

      if (bookerDeparted) {
        await tx.tripMember.updateMany({
          where: { tripId: trip.id, status: 'joined' },
          data: { shareEtb: null, shareConfirmed: false, paymentStatus: 'pending' },
        });
      } else if (fareRemainsActive && trip.finalFareEtb && trip.bookerId) {
        const split = calculateFareSplit(trip.finalFareEtb, remainingJoinedIds, trip.bookerId);
        for (const share of split.shares) {
          await tx.tripMember.update({
            where: { tripId_userId: { tripId: trip.id, userId: share.userId } },
            data: { shareEtb: share.shareEtb, shareConfirmed: false },
          });
        }
      } else {
        await tx.tripMember.updateMany({
          where: { tripId: trip.id, status: 'joined' },
          data: { shareConfirmed: false },
        });
      }
    });

    const actionText = reason === 'removed' ? 'was removed from' : 'left';
    const sysMsg = await this.chatService.createSystemMessage(
      trip.id,
      `${departingName ?? 'A member'} ${actionText} the trip.${
        bookerDeparted
          ? ' The booker role is now open again.'
          : fareRemainsActive
            ? ' Fare shares were recalculated; please confirm your share.'
            : ''
      }`,
    );

    this.chatGateway.emitNewMessage(trip.id, sysMsg);
    this.chatGateway.emitMemberLeft(trip.id, {
      userId: departingUserId,
      fullName: departingName,
      reason,
    });
    this.chatGateway.emitTripUpdated(trip.id, `member_${reason}`);

    if (reason === 'removed') {
      await this.notifications.notifyUser(departingUserId, 'member_removed', {
        tripId: trip.id,
        title: 'Removed from trip',
        body: `You were removed from ${trip.pickupLabel} → ${trip.destLabel}.`,
        actorId,
      });
    }

    const recipients = remainingJoinedIds.filter((id) => id !== actorId);
    if (recipients.length > 0) {
      if (bookerDeparted || fareRemainsActive) {
        await this.notifications.notifyUsers(recipients, 'fare_updated', {
          tripId: trip.id,
          title: 'Trip members updated',
          body: bookerDeparted
            ? 'The booker left the trip. Someone else can volunteer to book.'
            : 'A rider left, so fare shares changed. Please confirm your share.',
          actorId: departingUserId,
          actorName: departingName,
        });
      } else if (reason === 'left') {
        await this.notifications.notifyUsers(recipients, 'member_left', {
          tripId: trip.id,
          title: 'Rider left trip',
          body: `${departingName ?? 'A rider'} left ${trip.pickupLabel} → ${trip.destLabel}.`,
          actorId: departingUserId,
          actorName: departingName,
        });
      }
    }
  }
}
