import { calculateFareSplit } from './fare-split.util';

describe('calculateFareSplit', () => {
  it('splits evenly divisible fares across 3 members', () => {
    const result = calculateFareSplit(300, ['u1', 'u2', 'u3'], 'u1');
    expect(result.perRiderShareEtb).toBe(100);
    expect(result.bookerShareEtb).toBe(100);
    expect(result.shares.reduce((acc, s) => acc + s.shareEtb, 0)).toBe(300);
  });

  it('rounds non-booker shares up to the next multiple of 5 ETB and assigns remainder to booker', () => {
    // 310 / 3 = 103.33 -> ceil = 104 -> next multiple of 5 = 105
    // 2 non-bookers pay 105 each (210 total), booker pays 310 - 210 = 100
    const result = calculateFareSplit(310, ['booker', 'r1', 'r2'], 'booker');
    expect(result.perRiderShareEtb).toBe(105);
    expect(result.bookerShareEtb).toBe(100);
    expect(result.shares.find((s) => s.userId === 'r1')?.shareEtb).toBe(105);
    expect(result.shares.find((s) => s.userId === 'r2')?.shareEtb).toBe(105);
    expect(result.shares.find((s) => s.userId === 'booker')?.shareEtb).toBe(100);
    expect(result.shares.reduce((acc, s) => acc + s.shareEtb, 0)).toBe(310);
  });

  it('never totals under the final fare for 2 or 4 riders', () => {
    for (const fare of [73, 149, 251, 399, 512, 877]) {
      for (const count of [2, 3, 4]) {
        const members = Array.from({ length: count }, (_, idx) => `u${idx}`);
        const split = calculateFareSplit(fare, members, 'u0');
        const total = split.shares.reduce((sum, s) => sum + s.shareEtb, 0);
        expect(total).toBeGreaterThanOrEqual(fare);
        expect(split.perRiderShareEtb % 5).toBe(0);
      }
    }
  });

  it('throws if bookerId is not in joined members or fare is invalid', () => {
    expect(() => calculateFareSplit(0, ['u1', 'u2'], 'u1')).toThrow();
    expect(() => calculateFareSplit(200, ['u1', 'u2'], 'u3')).toThrow();
  });
});
