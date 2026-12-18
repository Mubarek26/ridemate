import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import Expo, { ExpoPushMessage } from 'expo-server-sdk';
import { AppLogger } from '../common/logger/app-logger.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsGateway } from './notifications.gateway';

export type NotificationType =
  | 'join_request'
  | 'request_accepted'
  | 'request_rejected'
  | 'new_message'
  | 'fare_updated'
  | 'trip_booked'
  | 'trip_cancelled'
  | 'departure_reminder'
  | 'rate_prompt'
  | 'trip_match'
  | 'route_alert'
  | 'member_joined'
  | 'member_left'
  | 'member_removed';

export interface NotificationPayload {
  tripId?: string;
  title: string;
  body: string;
  actorId?: string;
  actorName?: string | null;
  [key: string]: unknown;
}

@Injectable()
export class NotificationsService {
  private readonly expo: Expo;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly logger: AppLogger,
    private readonly notificationsGateway: NotificationsGateway,
  ) {
    const accessToken = this.config.get<string>('EXPO_ACCESS_TOKEN');
    this.expo = new Expo(accessToken ? { accessToken } : undefined);
  }

  async notifyUser(
    userId: string,
    type: NotificationType,
    payload: NotificationPayload,
    sendPush = true,
    broadcastId?: string,
  ): Promise<void> {
    const created = await this.prisma.notification.create({
      data: {
        userId,
        type,
        payload: payload as Prisma.InputJsonValue,
        ...(broadcastId ? { broadcastId } : {}),
      },
    });

    this.notificationsGateway.emitNotification(userId, created);

    if (!sendPush) {
      return;
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { pushToken: true },
    });

    if (!user?.pushToken || !Expo.isExpoPushToken(user.pushToken)) {
      return;
    }

    const message: ExpoPushMessage = {
      to: user.pushToken,
      sound: 'default',
      priority: 'high',
      channelId: 'default',
      title: payload.title,
      body: payload.body,
      data: { type, ...payload },
    };

    try {
      const chunks = this.expo.chunkPushNotifications([message]);
      for (const chunk of chunks) {
        await this.expo.sendPushNotificationsAsync(chunk);
      }
    } catch (error) {
      this.logger.warn(
        `Failed to send Expo push notification to user ${userId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
        'NotificationsService',
      );
    }
  }

  async notifyUsers(
    userIds: string[],
    type: NotificationType,
    payload: NotificationPayload,
    sendPush = true,
    broadcastId?: string,
  ): Promise<void> {
    const uniqueIds = Array.from(new Set(userIds));
    await Promise.all(
      uniqueIds.map((uid) => this.notifyUser(uid, type, payload, sendPush, broadcastId)),
    );
  }

  async listForUser(userId: string, limit = 50) {
    return this.prisma.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
    });
  }

  async markRead(userId: string, notificationId: string) {
    const existing = await this.prisma.notification.findFirst({
      where: { id: notificationId, userId },
    });
    if (!existing) {
      throw new NotFoundException({
        statusCode: 404,
        code: 'NOTIFICATION_NOT_FOUND',
        message: 'Notification not found',
      });
    }

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { readAt: existing.readAt ?? new Date() },
    });
  }
}
