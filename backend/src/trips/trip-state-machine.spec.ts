import {
  assertValidTripTransition,
  canAcceptNewMembers,
  canBookTrip,
  nextStatusAfterSeatChange,
} from './trip-state-machine';

describe('trip state machine', () => {
  it('allows valid spec transitions', () => {
    expect(() => assertValidTripTransition('open', 'full')).not.toThrow();
    expect(() => assertValidTripTransition('full', 'open')).not.toThrow();
    expect(() => assertValidTripTransition('open', 'booked')).not.toThrow();
    expect(() => assertValidTripTransition('full', 'booked')).not.toThrow();
    expect(() => assertValidTripTransition('booked', 'completed')).not.toThrow();
    expect(() => assertValidTripTransition('open', 'cancelled')).not.toThrow();
    expect(() => assertValidTripTransition('full', 'cancelled')).not.toThrow();
    expect(() => assertValidTripTransition('booked', 'cancelled')).not.toThrow();
  });

  it('rejects invalid transitions', () => {
    expect(() => assertValidTripTransition('open', 'completed')).toThrow();
    expect(() => assertValidTripTransition('completed', 'cancelled')).toThrow();
    expect(() => assertValidTripTransition('cancelled', 'open')).toThrow();
    expect(() => assertValidTripTransition('booked', 'open')).toThrow();
  });

  it('flips open <-> full based on seatsTaken and seatsTotal', () => {
    expect(nextStatusAfterSeatChange('open', 3, 3)).toBe('full');
    expect(nextStatusAfterSeatChange('full', 2, 3)).toBe('open');
    expect(nextStatusAfterSeatChange('booked', 2, 3)).toBe('booked');
  });

  it('only accepts new members while open', () => {
    expect(canAcceptNewMembers('open')).toBe(true);
    expect(canAcceptNewMembers('full')).toBe(false);
    expect(canAcceptNewMembers('booked')).toBe(false);
  });

  it('requires final fare and all shares confirmed before booking', () => {
    expect(canBookTrip('open', false, true).ok).toBe(false);
    expect(canBookTrip('open', true, false).ok).toBe(false);
    expect(canBookTrip('booked', true, true).ok).toBe(false);
    expect(canBookTrip('open', true, true).ok).toBe(true);
    expect(canBookTrip('full', true, true).ok).toBe(true);
  });
});
