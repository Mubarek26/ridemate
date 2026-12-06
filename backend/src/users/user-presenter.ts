import { User } from '@prisma/client';
import { maskPhoneNumber } from '../common/utils/phone.util';

export interface UserSummaryDto {
  id: string;
  phone: string;
  fullName: string | null;
  gender: string | null;
  avatarUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  tripsCompleted: number;
  noShowCount: number;
  language: string;
  isFlagged: boolean;
  isNewUser: boolean;
}

export interface PublicProfileDto {
  id: string;
  fullName: string | null;
  gender: string | null;
  avatarUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  tripsCompleted: number;
  noShowCount: number;
  isFlagged: boolean;
  phone: string;
  phoneVisible: boolean;
  isBlockedByMe?: boolean;
}

export function isUserFlagged(
  user: Pick<User, 'ratingAvg' | 'ratingCount' | 'noShowCount'>,
): boolean {
  const avg = Number(user.ratingAvg);
  return (user.ratingCount >= 5 && avg < 3.0) || user.noShowCount >= 3;
}

export function toOwnUserDto(user: User): UserSummaryDto {
  return {
    id: user.id,
    phone: user.phone,
    fullName: user.fullName,
    gender: user.gender,
    avatarUrl: user.avatarUrl,
    ratingAvg: Number(user.ratingAvg),
    ratingCount: user.ratingCount,
    tripsCompleted: user.tripsCompleted,
    noShowCount: user.noShowCount,
    language: user.language,
    isFlagged: isUserFlagged(user),
    isNewUser: !user.fullName,
  };
}

export function toPublicProfileDto(
  user: User,
  revealPhone: boolean,
  isBlockedByMe?: boolean,
): PublicProfileDto {
  return {
    id: user.id,
    fullName: user.fullName,
    gender: user.gender,
    avatarUrl: user.avatarUrl,
    ratingAvg: Number(user.ratingAvg),
    ratingCount: user.ratingCount,
    tripsCompleted: user.tripsCompleted,
    noShowCount: user.noShowCount,
    isFlagged: isUserFlagged(user),
    phone: revealPhone ? user.phone : maskPhoneNumber(user.phone),
    phoneVisible: revealPhone,
    ...(isBlockedByMe !== undefined ? { isBlockedByMe } : {}),
  };
}
