import { apiClient } from './client';
import type {
  AdminBroadcastItem,
  AdminProfile,
  AdminReportItem,
  AdminRole,
  AdminTripDetail,
  AdminTripListItem,
  AdminUserDetail,
  AdminUserItem,
  AnalyticsOverview,
  AuditLogItem,
  BroadcastSegment,
  HotspotPoint,
  LoginResponse,
  PaginatedResponse,
  ReportStatus,
  StaffMember,
  SystemSettings,
} from '../types/admin';

export const adminApi = {
  login: async (email: string, password: string): Promise<LoginResponse> => {
    const { data } = await apiClient.post<LoginResponse>('/admin/auth/login', { email, password });
    return data;
  },

  me: async (): Promise<AdminProfile> => {
    const { data } = await apiClient.get<AdminProfile>('/admin/auth/me');
    return data;
  },

  getOverview: async (): Promise<AnalyticsOverview> => {
    const { data } = await apiClient.get<AnalyticsOverview>('/admin/analytics/overview');
    return data;
  },

  getHotspots: async (): Promise<HotspotPoint[]> => {
    const { data } = await apiClient.get<HotspotPoint[]>('/admin/analytics/hotspots');
    return data;
  },

  listUsers: async (params: {
    q?: string;
    filter?: 'all' | 'flagged' | 'banned' | 'active';
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<AdminUserItem>> => {
    const { data } = await apiClient.get<PaginatedResponse<AdminUserItem>>('/admin/users', {
      params,
    });
    return data;
  },

  getUserDetail: async (id: string): Promise<AdminUserDetail> => {
    const { data } = await apiClient.get<AdminUserDetail>(`/admin/users/${id}`);
    return data;
  },

  setUserBan: async (
    id: string,
    payload: { isBanned: boolean; reason?: string },
  ): Promise<{ id: string; isBanned: boolean }> => {
    const { data } = await apiClient.patch<{ id: string; isBanned: boolean }>(
      `/admin/users/${id}/ban`,
      payload,
    );
    return data;
  },

  adjustNoShows: async (
    id: string,
    payload: { noShowCount: number; reason: string },
  ): Promise<{ id: string; noShowCount: number; isFlagged: boolean }> => {
    const { data } = await apiClient.patch<{
      id: string;
      noShowCount: number;
      isFlagged: boolean;
    }>(`/admin/users/${id}/no-shows`, payload);
    return data;
  },

  listTrips: async (params: {
    q?: string;
    status?: string;
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<AdminTripListItem>> => {
    const { data } = await apiClient.get<PaginatedResponse<AdminTripListItem>>('/admin/trips', {
      params,
    });
    return data;
  },

  getTripDetail: async (id: string): Promise<AdminTripDetail> => {
    const { data } = await apiClient.get<AdminTripDetail>(`/admin/trips/${id}`);
    return data;
  },

  forceCancelTrip: async (id: string, reason: string): Promise<AdminTripDetail> => {
    const { data } = await apiClient.post<AdminTripDetail>(`/admin/trips/${id}/cancel`, {
      reason,
    });
    return data;
  },

  listReports: async (params: {
    status?: ReportStatus | '';
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<AdminReportItem>> => {
    const { data } = await apiClient.get<PaginatedResponse<AdminReportItem>>('/admin/reports', {
      params,
    });
    return data;
  },

  updateReport: async (
    id: string,
    payload: {
      status: ReportStatus;
      resolutionNote?: string;
      banReportedUser?: boolean;
    },
  ): Promise<AdminReportItem> => {
    const { data } = await apiClient.patch<AdminReportItem>(`/admin/reports/${id}`, payload);
    return data;
  },

  listBroadcasts: async (params?: {
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<AdminBroadcastItem>> => {
    const { data } = await apiClient.get<PaginatedResponse<AdminBroadcastItem>>(
      '/admin/notifications/broadcasts',
      { params },
    );
    return data;
  },

  broadcastNotification: async (payload: {
    segment: BroadcastSegment;
    title: string;
    body: string;
  }): Promise<{ success: boolean; recipientCount: number; broadcast: AdminBroadcastItem }> => {
    const { data } = await apiClient.post<{
      success: boolean;
      recipientCount: number;
      broadcast: AdminBroadcastItem;
    }>('/admin/notifications/broadcast', payload);
    return data;
  },

  updateBroadcast: async (
    id: string,
    payload: { title?: string; body?: string },
  ): Promise<AdminBroadcastItem> => {
    const { data } = await apiClient.patch<AdminBroadcastItem>(
      `/admin/notifications/broadcasts/${id}`,
      payload,
    );
    return data;
  },

  deleteBroadcast: async (id: string): Promise<{ success: boolean; id: string }> => {
    const { data } = await apiClient.delete<{ success: boolean; id: string }>(
      `/admin/notifications/broadcasts/${id}`,
    );
    return data;
  },

  listStaff: async (): Promise<StaffMember[]> => {
    const { data } = await apiClient.get<StaffMember[]>('/admin/staff');
    return data;
  },

  createStaff: async (payload: {
    email: string;
    fullName: string;
    password: string;
    role: AdminRole;
  }): Promise<StaffMember> => {
    const { data } = await apiClient.post<StaffMember>('/admin/staff', payload);
    return data;
  },

  updateStaff: async (
    id: string,
    payload: { role?: AdminRole; isActive?: boolean; password?: string },
  ): Promise<StaffMember> => {
    const { data } = await apiClient.patch<StaffMember>(`/admin/staff/${id}`, payload);
    return data;
  },

  getSettings: async (): Promise<SystemSettings> => {
    const { data } = await apiClient.get<SystemSettings>('/admin/settings');
    return data;
  },

  updateSettings: async (payload: Partial<SystemSettings>): Promise<SystemSettings> => {
    const { data } = await apiClient.patch<SystemSettings>('/admin/settings', payload);
    return data;
  },

  listAuditLogs: async (params: {
    page?: number;
    limit?: number;
  }): Promise<PaginatedResponse<AuditLogItem>> => {
    const { data } = await apiClient.get<PaginatedResponse<AuditLogItem>>('/admin/audit-logs', {
      params,
    });
    return data;
  },
};
