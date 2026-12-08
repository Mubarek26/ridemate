import { BadRequestException } from '@nestjs/common';
import { CommuteService } from './commute.service';

describe('CommuteService', () => {
  const createService = () => {
    const prisma = {
      savedPlace: {
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        findFirst: jest.fn(),
        delete: jest.fn(),
      },
      commuteAlert: {
        findMany: jest.fn(),
        count: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findFirst: jest.fn(),
        delete: jest.fn(),
      },
      $queryRaw: jest.fn(),
    };

    const notifications = {
      notifyUsers: jest.fn().mockResolvedValue(undefined),
    };

    const service = new CommuteService(prisma as never, notifications as never);
    return { service, prisma, notifications };
  };

  it('rejects saving more than 10 places', async () => {
    const { service, prisma } = createService();
    prisma.savedPlace.count.mockResolvedValue(10);

    await expect(
      service.createSavedPlace('u-1', {
        name: 'Home',
        label: 'Ayat',
        lat: 9.02,
        lng: 38.86,
        icon: 'home',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('reuses nearby existing commute alert instead of duplicating', async () => {
    const { service, prisma } = createService();
    prisma.$queryRaw.mockResolvedValue([{ id: 'alert-1' }]);
    prisma.commuteAlert.update.mockResolvedValue({ id: 'alert-1', isActive: true });

    const res = await service.createCommuteAlert('u-1', {
      pickupLabel: 'Ayat',
      pickupLat: 9.02,
      pickupLng: 38.86,
      destLabel: 'Bole',
      destLat: 8.997,
      destLng: 38.787,
    });

    expect(res).toEqual({ id: 'alert-1', isActive: true });
    expect(prisma.commuteAlert.create).not.toHaveBeenCalled();
  });

  it('notifyMatchingAlertsForTrip excludes alreadyNotifiedUserIds and alerts matched watchers', async () => {
    const { service, prisma, notifications } = createService();
    prisma.$queryRaw.mockResolvedValue([
      { id: 'alert-1', user_id: 'user-already' },
      { id: 'alert-2', user_id: 'user-watcher' },
      { id: 'alert-3', user_id: 'user-watcher' },
    ]);

    const notified = await service.notifyMatchingAlertsForTrip(
      {
        id: 'trip-1',
        creatorId: 'creator-1',
        creatorName: 'Abebe',
        creatorGender: 'male',
        pickupLabel: 'Ayat',
        pickupLat: 9.02,
        pickupLng: 38.86,
        destLabel: 'Bole',
        destLat: 8.997,
        destLng: 38.787,
        womenOnly: false,
      },
      ['user-already'],
    );

    expect(notified).toEqual(['user-watcher']);
    expect(notifications.notifyUsers).toHaveBeenCalledWith(
      ['user-watcher'],
      'route_alert',
      expect.objectContaining({
        tripId: 'trip-1',
        title: 'Route alert: Ride posted!',
        actorId: 'creator-1',
      }),
    );
  });
});
