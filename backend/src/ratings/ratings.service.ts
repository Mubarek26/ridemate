import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SingleRatingDto } from './dto/ratings.dto';

@Injectable()
export class RatingsService {
  constructor(private readonly prisma: PrismaService) {}

  async submitRatings(raterId: string, tripId: string, ratings: SingleRatingDto[]) {
    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: {
        members: {
          where: { status: { in: ['joined', 'no_show'] } },
          select: { userId: true, status: true },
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
    if (trip.status !== 'completed') {
      throw new BadRequestException({
        statusCode: 400,
        code: 'TRIP_NOT_COMPLETED',
        message: 'Ratings can only be submitted after the trip is completed',
      });
    }

    const raterMembership = trip.members.find((m) => m.userId === raterId && m.status === 'joined');
    if (!raterMembership) {
      throw new ForbiddenException({
        statusCode: 403,
        code: 'JOINED_MEMBER_ONLY',
        message: 'Only riders who completed this trip can submit ratings',
      });
    }

    const validRateeIds = new Set(
      trip.members.filter((m) => m.userId !== raterId).map((m) => m.userId),
    );

    for (const item of ratings) {
      if (!validRateeIds.has(item.rateeId)) {
        throw new BadRequestException({
          statusCode: 400,
          code: 'INVALID_RATEE',
          message: `User ${item.rateeId} was not a fellow member on this trip`,
        });
      }
    }

    await this.prisma.$transaction(async (tx) => {
      for (const item of ratings) {
        const existing = await tx.rating.findUnique({
          where: {
            tripId_raterId_rateeId: {
              tripId,
              raterId,
              rateeId: item.rateeId,
            },
          },
        });
        if (existing) {
          throw new BadRequestException({
            statusCode: 400,
            code: 'ALREADY_RATED',
            message: 'You have already rated one or more of these riders for this trip',
          });
        }

        await tx.rating.create({
          data: {
            tripId,
            raterId,
            rateeId: item.rateeId,
            score: item.score,
            tags: item.tags ?? [],
            comment: item.comment?.trim() ?? null,
          },
        });

        const aggregate = await tx.rating.aggregate({
          where: { rateeId: item.rateeId },
          _avg: { score: true },
          _count: { score: true },
        });

        await tx.user.update({
          where: { id: item.rateeId },
          data: {
            ratingAvg: Number((aggregate._avg.score ?? 0).toFixed(2)),
            ratingCount: aggregate._count.score,
          },
        });
      }
    });

    return { success: true };
  }
}
