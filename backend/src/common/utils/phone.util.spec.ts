import { maskPhoneNumber, normalizeEthiopianPhone } from './phone.util';

describe('phone utilities', () => {
  it('normalizes valid Ethiopian mobile formats to +251', () => {
    expect(normalizeEthiopianPhone('+251911234567')).toBe('+251911234567');
    expect(normalizeEthiopianPhone('0911234567')).toBe('+251911234567');
    expect(normalizeEthiopianPhone('251711234567')).toBe('+251711234567');
    expect(normalizeEthiopianPhone('+251 91-123-4567')).toBe('+251911234567');
  });

  it('rejects non-Ethiopian or malformed numbers', () => {
    expect(() => normalizeEthiopianPhone('+14155550100')).toThrow();
    expect(() => normalizeEthiopianPhone('0811234567')).toThrow();
    expect(() => normalizeEthiopianPhone('12345')).toThrow();
  });

  it('masks phone numbers cleanly', () => {
    expect(maskPhoneNumber('+251911234567')).toBe('+25191****67');
  });
});
