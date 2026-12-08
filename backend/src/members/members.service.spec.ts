import { MembersService } from './members.service';

describe('MembersService notification recipients', () => {
  const createService = () => {
    const mockTx = {
      tripMember: {
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      trip: {
        update: jest.fn().mockResolvedValue({}),
      },
    };

    const prisma = {
      trip: {
        findUnique: jest.fn(),
      },
      $transaction: jest.fn((cb: (tx: typeof mockTx) => Promise<unknown>) => cb(mockTx)),
    };

    const tripsService = {
      getTripById: jest.fn().mockResolvedValue({ id: 'trip-1' }),
    };

    const chatService = {
      createSystemMessage: jest.fn().mockResolvedValue({ id: 'msg-1' }),
    };

    const chatGateway = {
      emitNewMessage: jest.fn(),
      emitMemberJoined: jest.fn(),
      emitMemberLeft: jest.fn(),
      emitTripUpdated: jest.fn(),
    };

    const notifications = {
      notifyUser: jest.fn().mockResolvedValue(undefined),
      notifyUsers: jest.fn().mockResolvedValue(undefined),
    };

    const service = new MembersService(
      prisma as never,
      tripsService as never,
      chatService as never,
      chatGateway as never,
      notifications as never,
    );

    return { service, prisma, notifications };
  };

  it('acceptMember notifies only targetUser with request_accepted and excludes both creator and targetUser from fare_updated/member_joined', async () => {
    const { service, prisma, notifications } = createService();

    prisma.trip.findUnique.mockResolvedValue({
      id: 'trip-1',
      creatorId: 'creator-1',
      bookerId: 'creator-1',
      pickupLabel: 'Bole',
      destLabel: 'Piassa',
      status: 'open',
      seatsTaken: 2,
      seatsTotal: 4,
      finalFareEtb: 300,
      members: [
        { id: 'm-1', userId: 'creator-1', status: 'joined', user: { fullName: 'Creator' } },
        { id: 'm-2', userId: 'rider-2', status: 'joined', user: { fullName: 'Existing Rider' } },
        { id: 'm-3', userId: 'rider-3', status: 'requested', user: { fullName: 'New Joiner' } },
      ],
    });

    await service.acceptMember('creator-1', 'trip-1', 'rider-3');

    expect(notifications.notifyUser).toHaveBeenCalledTimes(1);
    expect(notifications.notifyUser).toHaveBeenCalledWith(
      'rider-3',
      'request_accepted',
      expect.objectContaining({
        tripId: 'trip-1',
        title: 'Join request accepted',
        actorId: 'creator-1',
      }),
    );

    expect(notifications.notifyUsers).toHaveBeenCalledTimes(1);
    expect(notifications.notifyUsers).toHaveBeenCalledWith(
      ['rider-2'],
      'fare_updated',
      expect.objectContaining({
        tripId: 'trip-1',
        actorId: 'rider-3',
      }),
    );
  });

  it('leaveTrip excludes departing rider and notifies remaining creator/riders', async () => {
    const { service, prisma, notifications } = createService();

    prisma.trip.findUnique.mockResolvedValue({
      id: 'trip-1',
      creatorId: 'creator-1',
      bookerId: null,
      pickupLabel: 'Bole',
      destLabel: 'Piassa',
      status: 'open',
      seatsTaken: 2,
      seatsTotal: 4,
      finalFareEtb: null,
      members: [
        { id: 'm-1', userId: 'creator-1', status: 'joined', user: { fullName: 'Creator' } },
        { id: 'm-2', userId: 'rider-2', status: 'joined', user: { fullName: 'Leaving Rider' } },
      ],
    });

    await service.leaveTrip('rider-2', 'trip-1');

    expect(notifications.notifyUser).not.toHaveBeenCalled();
    expect(notifications.notifyUsers).toHaveBeenCalledTimes(1);
    expect(notifications.notifyUsers).toHaveBeenCalledWith(
      ['creator-1'],
      'member_left',
      expect.objectContaining({
        tripId: 'trip-1',
        actorId: 'rider-2',
      }),
    );
  });
});
