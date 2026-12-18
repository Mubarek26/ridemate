import type { AdminProfile, AdminRole, ReportStatus } from '../store/authStore';

export type { AdminProfile, AdminRole, ReportStatus };

export interface LoginResponse {
  accessToken: string;
  admin: AdminProfile;
}

export interface AnalyticsOverview {
  kpis: {
    totalUsers: number;
    bannedUsers: number;
    flaggedUsers: number;
    totalTrips: number;
    activeTrips: number;
    completedTrips: number;
    cancelledTrips: number;
    completionRate: number;
    openReports: number;
    avgFinalFareEtb: number;
  };
  tripsByStatus: Record<string, number>;
  dailyTrips: Array<{ day: string; count: number }>;
  topRoutes: Array<{ pickupLabel: string; destLabel: string; tripsCount: number }>;
}

export interface HotspotPoint {
  label: string;
  lat: number;
  lng: number;
  count: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface AdminUserItem {
  id: string;
  phone: string;
  fullName: string | null;
  gender: 'male' | 'female' | 'other' | null;
  ratingAvg: number;
  ratingCount: number;
  tripsCompleted: number;
  noShowCount: number;
  language: string;
  isBanned: boolean;
  banReason: string | null;
  bannedAt: string | null;
  isFlagged: boolean;
  createdAt: string;
}

export interface TripSummary {
  id: string;
  creatorId: string;
  bookerId: string | null;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  destLabel: string;
  destLat: number;
  destLng: number;
  departAt: string;
  seatsTotal: number;
  seatsTaken: number;
  status: 'open' | 'full' | 'booked' | 'completed' | 'cancelled';
  estimatedFareEtb: number | null;
  finalFareEtb: number | null;
  rideApp: string | null;
  carModel: string | null;
  carColor: string | null;
  plateNumber: string | null;
  womenOnly: boolean;
  notes: string | null;
  createdAt: string;
}

export interface AdminUserDetail extends AdminUserItem {
  createdTrips: TripSummary[];
  reportsAgainst: Array<{
    id: string;
    tripId: string | null;
    reason: string;
    details: string | null;
    status: ReportStatus;
    createdAt: string;
    reporter: { id: string; fullName: string | null; phone: string };
  }>;
  ratingsReceived: Array<{
    id: string;
    tripId: string;
    score: number;
    comment: string | null;
    createdAt: string;
    rater: { id: string; fullName: string | null };
  }>;
}

export interface AdminTripListItem extends TripSummary {
  creator: { id: string; fullName: string | null; phone: string };
}

export interface AdminTripDetail extends TripSummary {
  creator: { id: string; fullName: string | null; phone: string; ratingAvg: string | number };
  members: Array<{
    id: string;
    userId: string;
    role: 'creator' | 'member';
    status: 'requested' | 'joined' | 'rejected' | 'left' | 'removed' | 'no_show';
    shareEtb: number | null;
    shareConfirmed: boolean;
    paymentStatus: 'pending' | 'paid';
    paymentMethod: string | null;
    user: { id: string; fullName: string | null; phone: string; ratingAvg: string | number };
  }>;
  messages: Array<{
    id: string;
    senderId: string | null;
    body: string;
    type: 'text' | 'system';
    createdAt: string;
    sender: { id: string; fullName: string | null; phone: string } | null;
  }>;
  reports: Array<{
    id: string;
    reason: string;
    details: string | null;
    status: ReportStatus;
    createdAt: string;
  }>;
}

export interface AdminReportItem {
  id: string;
  tripId: string | null;
  reason: string;
  details: string | null;
  status: ReportStatus;
  resolutionNote: string | null;
  resolvedAt: string | null;
  createdAt: string;
  reporter: { id: string; fullName: string | null; phone: string };
  reportedUser: { id: string; fullName: string | null; phone: string; isBanned: boolean };
  assignedTo: { id: string; fullName: string; email: string } | null;
}

export interface StaffMember {
  id: string;
  email: string;
  fullName: string | null;
  role: AdminRole;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface SystemSettings {
  matchPickupRadiusM: number;
  matchDestRadiusM: number;
  matchTimeWindowMinutes: number;
  maxSeatsPerTrip: number;
  tripDailyCreateLimit: number;
  otpRequired: boolean;
  autoFlagMinAvg: number;
  autoFlagMaxNoShows: number;
}

export interface AuditLogItem {
  id: string;
  adminId: string | null;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  metadata: Record<string, unknown> | null;
  ipAddress: string | null;
  createdAt: string;
  admin: { id: string; email: string; fullName: string; role: AdminRole } | null;
}

export type BroadcastSegment = 'all' | 'active_7d' | 'flagged';

export interface AdminBroadcastItem {
  id: string;
  segment: BroadcastSegment;
  title: string;
  body: string;
  recipientCount: number;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
  createdBy: { id: string; email: string; fullName: string } | null;
}
