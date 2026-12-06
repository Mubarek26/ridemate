import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AppLogger } from '../common/logger/app-logger.service';
import { NotificationsService } from '../notifications/notifications.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class TripsSchedulerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly notifications: NotificationsService,
    private readonly logger: AppLogger,
  ) {}

  @Cron(CronExpression.EVERY_5_MINUTES)
  async handleScheduledTripTasks(): Promise<void> {
    await Promise.all([this.sendDepartureReminders(), this.autoCompleteBookedTrips()]);
  }

  async sendDepartureReminders(): Promise<void> {
    const now = new Date();
    const thirtyMinutesFromNow = new Date(now.getTime() + 30 * 60 * 1000);

    const upcomingTrips = await this.prisma.trip.findMany({
      where: {
        reminderSent: false,
        status: { in: ['open', 'full', 'booked'] },
        departAt: { gte: now, lte: thirtyMinutesFromNow },
      },
      include: {
        members: { where: { status: 'joined' }, select: { userId: true } },
      },
    });

    for (const trip of upcomingTrips) {
      await this.prisma.trip.update({
        where: { id: trip.id },
        data: { reminderSent: true },
      });

      const memberIds = trip.members.map((m) => m.userId);
      if (memberIds.length > 0) {
        await this.notifications.notifyUsers(memberIds, 'departure_reminder', {
          tripId: trip.id,
          title: 'Ride departing soon',
          body: `Your shared ride (${trip.pickupLabel} → ${trip.destLabel}) departs within 30 minutes.`,
        });
      }
    }
  }

  async autoCompleteBookedTrips(): Promise<void> {
    const hours = Number(this.config.get<string>('AUTO_COMPLETE_HOURS_AFTER_DEPART', '6'));
    const cutoff = new Date(Date.now() - hours * 60 * 60 * 1000);

    const staleBookedTrips = await this.prisma.trip.findMany({
      where: {
        status: 'booked',
        departAt: { lte: cutoff },
      },
      include: {
        members: { where: { status: 'joined' }, select: { userId: true } },
      },
    });

    for (const trip of staleBookedTrips) {
      const joinedUserIds = trip.members.map((m) => m.userId);
      await this.prisma.$transaction(async (tx) => {
        await tx.trip.update({
          where: { id: trip.id },
          data: { status: 'completed' },
        });
        if (joinedUserIds.length > 0) {
          await tx.user.updateMany({
            where: { id: { in: joinedUserIds } },
            data: { tripsCompleted: { increment: 1 } },
          });
        }
      });

      if (joinedUserIds.length > 0) {
        await this.notifications.notifyUsers(joinedUserIds, 'rate_prompt', {
          tripId: trip.id,
          title: 'How was your ride?',
          body: `Your trip (${trip.pickupLabel} → ${trip.destLabel}) is complete. Rate your ride mates!`,
        });
      }

      this.logger.log(`Auto-completed trip ${trip.id}`, 'TripsSchedulerService');
    }
  }
}
