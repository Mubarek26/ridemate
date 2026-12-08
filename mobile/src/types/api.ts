export type TripStatus = 'open' | 'full' | 'booked' | 'completed' | 'cancelled';
export type TripMemberRole = 'creator' | 'member';
export type TripMemberStatus =
  | 'requested'
  | 'joined'
  | 'rejected'
  | 'left'
  | 'removed'
  | 'no_show';
export type PaymentStatus = 'pending' | 'paid';
export type MessageType = 'text' | 'system';

export interface UserSummary {
  id: string;
  phone: string;
  fullName: string | null;
  gender: 'male' | 'female' | 'other' | null;
  avatarUrl: string | null;
  ratingAvg: number;
  ratingCount: number;
  tripsCompleted: number;
  noShowCount: number;
  language: 'en' | 'am';
  isFlagged: boolean;
  isNewUser: boolean;
}

export interface PublicProfile {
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

export interface AuthTokensResponse {
  accessToken: string;
  refreshToken: string;
  user: UserSummary;
  isNewUser: boolean;
}

export interface TripMemberDto {
  id: string;
  userId: string;
  role: TripMemberRole;
  status: TripMemberStatus;
  shareEtb: number | null;
  shareConfirmed: boolean;
  paymentStatus: PaymentStatus;
  paymentMethod?: 'cash' | 'mobile_money' | null;
  user: {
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
  };
}

export interface TripDetail {
  id: string;
  creatorId: string;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  destLabel: string;
  destLat: number;
  destLng: number;
  departAt: string;
  seatsTotal: number;
  seatsTaken: number;
  seatsAvailable: number;
  estimatedFareEtb: number | null;
  finalFareEtb: number | null;
  bookerId: string | null;
  rideApp: string | null;
  carModel: string | null;
  carColor: string | null;
  plateNumber: string | null;
  womenOnly: boolean;
  notes: string | null;
  status: TripStatus;
  createdAt: string;
  updatedAt: string;
  myMembershipStatus: TripMemberStatus | null;
  myRole: TripMemberRole | null;
  creator: {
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
  };
  members: TripMemberDto[];
}

export interface SearchTripResult {
  id: string;
  creatorId: string;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  destLabel: string;
  destLat: number;
  destLng: number;
  departAt: string;
  seatsTotal: number;
  seatsTaken: number;
  seatsAvailable: number;
  estimatedFareEtb: number | null;
  finalFareEtb: number | null;
  bookerId: string | null;
  rideApp: string | null;
  carModel: string | null;
  carColor: string | null;
  plateNumber: string | null;
  womenOnly: boolean;
  notes: string | null;
  status: TripStatus;
  pickupDistanceM: number;
  destDistanceM: number;
  timeDiffMinutes: number;
  matchScore: number;
  creator: {
    id: string;
    fullName: string | null;
    gender: string | null;
    avatarUrl: string | null;
    ratingAvg: number;
    ratingCount: number;
    tripsCompleted: number;
    noShowCount: number;
    isFlagged: boolean;
  };
}

export interface RequestsInbox {
  outgoing: Array<{
    requestId: string;
    requestedAt: string;
    trip: TripDetail;
  }>;
  incoming: Array<{
    requestId: string;
    tripId: string;
    pickupLabel: string;
    destLabel: string;
    departAt: string;
    requestedAt: string;
    requester: {
      id: string;
      fullName: string | null;
      gender: string | null;
      avatarUrl: string | null;
      ratingAvg: number;
      ratingCount: number;
      tripsCompleted: number;
      noShowCount: number;
      isFlagged: boolean;
    };
  }>;
}

export interface ChatMessage {
  id: string;
  tripId: string;
  senderId: string | null;
  senderName: string | null;
  senderAvatarUrl: string | null;
  body: string;
  type: MessageType;
  createdAt: string;
  pendingOffline?: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  type: string;
  payload: {
    tripId?: string;
    title: string;
    body: string;
    actorId?: string;
    actorName?: string | null;
  };
  readAt: string | null;
  createdAt: string;
}

export interface PickedLocation {
  label: string;
  lat: number;
  lng: number;
}

export interface PlaceSuggestion {
  id: string;
  name: string;
  subtitle: string;
  label: string;
  lat: number;
  lng: number;
  source: 'popular' | 'frequent' | 'osm' | 'recent';
  usageCount?: number;
}

export type SavedPlaceIcon = 'home' | 'work' | 'school' | 'pin';

export interface SavedPlace {
  id: string;
  userId: string;
  name: string;
  label: string;
  lat: number;
  lng: number;
  icon: SavedPlaceIcon;
  createdAt: string;
  updatedAt: string;
}

export interface CommuteAlert {
  id: string;
  userId: string;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  destLabel: string;
  destLat: number;
  destLng: number;
  pickupRadiusM: number;
  destRadiusM: number;
  womenOnly: boolean;
  isActive: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
  updatedAt: string;
}
