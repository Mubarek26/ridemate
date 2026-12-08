import { SavedPlaceIcon } from '../types/api';

export function getSavedPlaceIconEmoji(icon: SavedPlaceIcon | string): string {
  switch (icon) {
    case 'home':
      return '🏠';
    case 'work':
      return '💼';
    case 'school':
      return '🎓';
    default:
      return '📍';
  }
}

export function formatEtb(amount: number): string {
  return `${Math.round(amount).toLocaleString()} ETB`;
}

export function formatDateTime(iso: string, locale = 'en'): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  const tag = locale === 'am' ? 'am-ET' : 'en-US';
  try {
    return new Intl.DateTimeFormat(tag, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    }).format(date);
  } catch {
    return date.toLocaleString();
  }
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} m`;
  }
  return `${(meters / 1000).toFixed(1)} km`;
}

export function normalizeEthiopianPhoneInput(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '').trim();
  if (/^\+251[79]\d{8}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^251[79]\d{8}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^0[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned.slice(1)}`;
  }
  if (/^[79]\d{8}$/.test(cleaned)) {
    return `+251${cleaned}`;
  }
  return cleaned;
}

export function calculateLocalSharePreview(finalFareEtb: number, memberCount: number) {
  if (finalFareEtb <= 0 || memberCount <= 0) {
    return { perRider: 0, bookerShare: 0 };
  }
  const rawPerPerson = Math.ceil(finalFareEtb / memberCount);
  const perRider = Math.ceil(rawPerPerson / 5) * 5;
  const bookerShare = Math.max(0, finalFareEtb - perRider * (memberCount - 1));
  return { perRider, bookerShare };
}
