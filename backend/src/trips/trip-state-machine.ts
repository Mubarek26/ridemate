import { BadRequestException } from '@nestjs/common';
import { TripStatus } from '@prisma/client';

/**
 * Pure trip state machine enforcing Spec Section 7 transitions.
 */
export function assertValidTripTransition(from: TripStatus, to: TripStatus): void {
  const allowed: Record<TripStatus, TripStatus[]> = {
    open: ['full', 'booked', 'cancelled'],
    full: ['open', 'booked', 'cancelled'],
    booked: ['completed', 'cancelled'],
    completed: [],
    cancelled: [],
  };

  if (!allowed[from].includes(to)) {
    throw new BadRequestException({
      statusCode: 400,
      code: 'INVALID_TRIP_TRANSITION',
      message: `Cannot transition trip from ${from} to ${to}`,
    });
  }
}

export function nextStatusAfterSeatChange(
  currentStatus: TripStatus,
  seatsTaken: number,
  seatsTotal: number,
): TripStatus {
  if (currentStatus === 'open' && seatsTaken >= seatsTotal) {
    return 'full';
  }
  if (currentStatus === 'full' && seatsTaken < seatsTotal) {
    return 'open';
  }
  return currentStatus;
}

export function canAcceptNewMembers(status: TripStatus): boolean {
  return status === 'open';
}

export function canBookTrip(
  status: TripStatus,
  allJoinedSharesConfirmed: boolean,
  hasFinalFare: boolean,
): { ok: boolean; reason?: string } {
  if (status !== 'open' && status !== 'full') {
    return { ok: false, reason: `Trip is already ${status}` };
  }
  if (!hasFinalFare) {
    return { ok: false, reason: 'Final fare must be entered before marking booked' };
  }
  if (!allJoinedSharesConfirmed) {
    return { ok: false, reason: 'All joined members must confirm their share first' };
  }
  return { ok: true };
}
