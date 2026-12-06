import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { MessageType } from '@prisma/client';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

export interface ChatMessageDto {
  id: string;
  tripId: string;
  senderId: string | null;
  senderName: string | null;
  senderAvatarUrl: string | null;
  body: string;
  type: MessageType;
  createdAt: Date;
}

@Injectable()
export class ChatService {
  private readonly userMessageTimestamps = new Map<string, number[]>();
  private readonly maxMessagesPerMinute = 20;
  private readonly maxMessageLength = 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  async assertTripChatMember(userId: string, tripId: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      select: { id: true, creatorId: true, status: true, pickupLabel: true, destLabel: true },
    });
    if (!trip) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'TRIP_NOT_FOUND',
        message: 'Trip not found',
      });
    }

    const member = await this.prisma.tripMember.findUnique({
      where: { tripId_userId: { tripId, userId } },
      select: { status: true },
    });

    const isAllowed = trip.creatorId === userId || member?.status === 'joined';
    if (!isAllowed) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'CHAT_ACCESS_DENIED',
        message: 'Only joined trip members can access this chat',
      });
    }

    return trip;
  }

  async getMessages(userId: string, tripId: string, cursor?: string, limit = 30) {
    await this.assertTripChatMember(userId, tripId);
    const take = Math.min(Math.max(limit, 1), 100);

    let cursorCreatedAt: Date | undefined;
    if (cursor) {
      const cursorRow = await this.prisma.message.findFirst({
        where: { id: cursor, tripId },
        select: { createdAt: true },
      });
      if (cursorRow) {
        cursorCreatedAt = cursorRow.createdAt;
      }
    }

    const rows = await this.prisma.message.findMany({
      where: {
        tripId,
        ...(cursorCreatedAt
          ? {
              OR: [
                { createdAt: { lt: cursorCreatedAt } },
                { createdAt: cursorCreatedAt, id: { lt: cursor } },
              ],
            }
          : {}),
      },
      include: {
        sender: {
          select: { id: true, fullName: true, avatarUrl: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: take + 1,
    });

    const hasMore = rows.length > take;
    const sliced = hasMore ? rows.slice(0, take) : rows;
    const nextCursor = hasMore ? sliced[sliced.length - 1].id : null;

    return {
      messages: sliced.map((m) => this.formatMessage(m)),
      nextCursor,
    };
  }

  async sendTextMessage(userId: string, tripId: string, rawBody: string): Promise<ChatMessageDto> {
    const trip = await this.assertTripChatMember(userId, tripId);

    if (trip.status === 'cancelled') {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'CHAT_READ_ONLY',
        message: 'This trip is cancelled and the chat is read-only',
      });
    }

    const body = rawBody.trim();
    if (!body) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'EMPTY_MESSAGE',
        message: 'Message cannot be empty',
      });
    }
    if (body.length > this.maxMessageLength) {
      throw new BadRequestException({
        statusCode: 400,
        code: 'MESSAGE_TOO_LONG',
        message: `Message cannot exceed ${this.maxMessageLength} characters`,
      });
    }

    this.enforceMessageRateLimit(userId);

    const created = await this.prisma.message.create({
      data: {
        tripId,
        senderId: userId,
        body,
        type: 'text',
      },
      include: {
        sender: {
          select: { id: true, fullName: true, avatarUrl: true },
        },
      },
    });

    const otherMembers = await this.prisma.tripMember.findMany({
      where: {
        tripId,
        status: 'joined',
        userId: { not: userId },
      },
      select: { userId: true },
    });

    if (otherMembers.length > 0) {
      const senderName = created.sender?.fullName ?? 'RideMate member';
      await this.notifications.notifyUsers(
        otherMembers.map((m) => m.userId),
        'new_message',
        {
          tripId,
          title: `${senderName} (${trip.pickupLabel} → ${trip.destLabel})`,
          body: body.length > 100 ? `${body.slice(0, 97)}...` : body,
          actorId: userId,
          actorName: senderName,
        },
      );
    }

    return this.formatMessage(created);
  }

  async createSystemMessage(tripId: string, body: string): Promise<ChatMessageDto> {
    const created = await this.prisma.message.create({
      data: {
        tripId,
        senderId: null,
        body,
        type: 'system',
      },
      include: {
        sender: {
          select: { id: true, fullName: true, avatarUrl: true },
        },
      },
    });
    return this.formatMessage(created);
  }

  private enforceMessageRateLimit(userId: string): void {
    const now = Date.now();
    const oneMinuteAgo = now - 60 * 1000;
    const recent = (this.userMessageTimestamps.get(userId) ?? []).filter((ts) => ts > oneMinuteAgo);
    if (recent.length >= this.maxMessagesPerMinute) {
      throw new BadRequestException({
        statusCode: 429,
        code: 'MESSAGE_RATE_LIMITED',
        message: 'Too many messages sent. Please slow down.',
      });
    }
    recent.push(now);
    this.userMessageTimestamps.set(userId, recent);
  }

  private formatMessage(m: {
    id: string;
    tripId: string;
    senderId: string | null;
    body: string;
    type: MessageType;
    createdAt: Date;
    sender: { id: string; fullName: string | null; avatarUrl: string | null } | null;
  }): ChatMessageDto {
    return {
      id: m.id,
      tripId: m.tripId,
      senderId: m.senderId,
      senderName: m.sender?.fullName ?? null,
      senderAvatarUrl: m.sender?.avatarUrl ?? null,
      body: m.body,
      type: m.type,
      createdAt: m.createdAt,
    };
  }
}
