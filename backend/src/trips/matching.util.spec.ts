import {
  computeMatchScore,
  doDepartureTimesOverlap,
  timeDiffMinutesBetween,
} from './matching.util';

describe('matching utilities', () => {
  it('computes match score using pickup + dest + abs(timeDiff) * 20', () => {
    expect(computeMatchScore(200, 350, 10)).toBe(750);
    expect(computeMatchScore(200, 350, -10)).toBe(750);
    expect(computeMatchScore(0, 0, 0)).toBe(0);
  });

  it('ranks closer and more timely trips lower (better)', () => {
    const close = computeMatchScore(150, 200, 5); // 450
    const far = computeMatchScore(800, 1200, 25); // 2500
    expect(close).toBeLessThan(far);
  });

  it('computes signed minute difference accurately', () => {
    const a = new Date('2026-12-05T10:30:00Z');
    const b = new Date('2026-12-05T10:00:00Z');
    expect(timeDiffMinutesBetween(a, b)).toBe(30);
    expect(timeDiffMinutesBetween(b, a)).toBe(-30);
  });

  it('detects 2-hour overlapping departure times', () => {
    const base = new Date('2026-12-05T10:00:00Z');
    const ninetyMinsLater = new Date('2026-12-05T11:30:00Z');
    const twoHoursLater = new Date('2026-12-05T12:00:00Z');
    const threeHoursEarlier = new Date('2026-12-05T07:00:00Z');

    expect(doDepartureTimesOverlap(base, ninetyMinsLater, 2)).toBe(true);
    expect(doDepartureTimesOverlap(base, twoHoursLater, 2)).toBe(false);
    expect(doDepartureTimesOverlap(base, threeHoursEarlier, 2)).toBe(false);
  });
});
