import { BadRequestException } from '@nestjs/common';

/**
 * Normalizes Ethiopian mobile phone numbers to E.164 (+2517XXXXXXXX or +2519XXXXXXXX).
 * Accepts +251..., 251..., or 09.../07... formats.
 */
export function normalizeEthiopianPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '').trim();

  let normalized: string;
  if (/^\+251[79]\d{8}$/.test(cleaned)) {
    normalized = cleaned;
  } else if (/^251[79]\d{8}$/.test(cleaned)) {
    normalized = `+${cleaned}`;
  } else if (/^0[79]\d{8}$/.test(cleaned)) {
    normalized = `+251${cleaned.slice(1)}`;
  } else {
    throw new BadRequestException({
      statusCode: 400,
      code: 'INVALID_PHONE',
      message: 'Phone number must be a valid Ethiopian mobile number (+2519... or +2517...)',
    });
  }

  return normalized;
}

export function maskPhoneNumber(phone: string): string {
  if (phone.length < 7) {
    return '***';
  }
  return `${phone.slice(0, 6)}****${phone.slice(-2)}`;
}
