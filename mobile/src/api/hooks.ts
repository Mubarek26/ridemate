import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/authStore';
import {
  AuthTokensResponse,
  ChatMessage,
  CommuteAlert,
  NotificationItem,
  PublicProfile,
  RequestsInbox,
  SavedPlace,
  SavedPlaceIcon,
  SearchTripResult,
  TripDetail,
  UserSummary,
} from '../types/api';
import {
  cacheCommuteAlerts,
  cacheMyTrips,
  cacheNearbyTrips,
  cacheNotifications,
  cacheSavedPlaces,
  cacheSearchResults,
  cacheTripDetail,
  cacheTripMessages,
  loadCachedCommuteAlerts,
  loadCachedMyTrips,
  loadCachedNearbyTrips,
  loadCachedNotifications,
  loadCachedSavedPlaces,
  loadCachedSearchResults,
  loadCachedTripDetail,
  loadCachedTripMessages,
} from '../utils/offlineCache';
import { apiClient } from './client';

export interface SearchTripsParams {
  pickupLat: number;
  pickupLng: number;
  destLat: number;
  destLng: number;
  departAt?: string;
  radius?: number;
  timeWindowMinutes?: number;
  womenOnly?: boolean;
  seats?: number;
}

export function useMeQuery() {
  const accessToken = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: ['me'],
    enabled: Boolean(accessToken),
    queryFn: async () => {
      const { data } = await apiClient.get<UserSummary>('/users/me');
      await useAuthStore.getState().setUser(data);
      return data;
    },
  });
}

export function useNearbyTripsQuery(lat: number, lng: number, enabled = true) {
  return useQuery({
    queryKey: ['trips', 'nearby', lat.toFixed(3), lng.toFixed(3)],
    enabled,
    placeholderData: (previousData) => previousData,
    queryFn: async () => {
      try {
        const { data } = await apiClient.get<SearchTripResult[]>('/trips/nearby', {
          params: { lat, lng, radius: 25000 },
        });
        await cacheNearbyTrips(data);
        return data;
      } catch (err) {
        const cached = await loadCachedNearbyTrips();
        if (cached.length > 0) {
          return cached;
        }
        throw err;
      }
    },
  });
}

export function useSearchTripsQuery(params: SearchTripsParams | null) {
  return useQuery({
    queryKey: ['trips', 'search', params],
    enabled: Boolean(params),
    queryFn: async () => {
      try {
        const { data } = await apiClient.get<SearchTripResult[]>('/trips/search', {
          params,
        });
        await cacheSearchResults(data);
        return data;
      } catch (err) {
        const cached = await loadCachedSearchResults();
        if (cached.length > 0) {
          return cached;
        }
        throw err;
      }
    },
  });
}

export function useMyTripsQuery(status: 'upcoming' | 'past') {
  return useQuery({
    queryKey: ['trips', 'mine', status],
    queryFn: async () => {
      try {
        const { data } = await apiClient.get<TripDetail[]>('/trips/mine', {
          params: { status },
        });
        if (status === 'upcoming') {
          await cacheMyTrips(data);
        }
        return data;
      } catch (err) {
        if (status === 'upcoming') {
          const cached = await loadCachedMyTrips();
          if (cached.length > 0) {
            return cached;
          }
        }
        throw err;
      }
    },
  });
}

export function useRequestsInboxQuery() {
  return useQuery({
    queryKey: ['trips', 'requests', 'inbox'],
    queryFn: async () => {
      const { data } = await apiClient.get<RequestsInbox>('/trips/requests/inbox');
      return data;
    },
  });
}

export function useTripDetailsQuery(tripId: string) {
  return useQuery({
    queryKey: ['trip', tripId],
    enabled: Boolean(tripId),
    queryFn: async () => {
      try {
        const { data } = await apiClient.get<TripDetail>(`/trips/${tripId}`);
        await cacheTripDetail(data);
        return data;
      } catch (err) {
        const cached = await loadCachedTripDetail(tripId);
        if (cached) {
          return cached;
        }
        throw err;
      }
    },
  });
}

export function useTripMatchesQuery(tripId: string, enabled = true) {
  return useQuery({
    queryKey: ['trip', tripId, 'matches'],
    enabled: Boolean(tripId) && enabled,
    queryFn: async () => {
      const { data } = await apiClient.get<SearchTripResult[]>(`/trips/${tripId}/matches`);
      return data;
    },
  });
}

export function useTripMessagesQuery(tripId: string) {
  return useQuery({
    queryKey: ['trip', tripId, 'messages'],
    enabled: Boolean(tripId),
    queryFn: async () => {
      try {
        const { data } = await apiClient.get<{ messages: ChatMessage[]; nextCursor: string | null }>(
          `/trips/${tripId}/messages`,
        );
        await cacheTripMessages(tripId, data);
        return data;
      } catch (err) {
        const cached = await loadCachedTripMessages(tripId);
        if (cached) {
          return cached;
        }
        throw err;
      }
    },
  });
}

export function usePublicProfileQuery(userId: string) {
  return useQuery({
    queryKey: ['user', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data } = await apiClient.get<PublicProfile>(`/users/${userId}`);
      return data;
    },
  });
}

export function useBlockedUsersQuery() {
  return useQuery({
    queryKey: ['users', 'blocks'],
    queryFn: async () => {
      const { data } = await apiClient.get<
        Array<{
          id: string;
          fullName: string | null;
          avatarUrl: string | null;
          ratingAvg: number;
          tripsCompleted: number;
          blockedAt: string;
        }>
      >('/users/me/blocks');
      return data;
    },
  });
}

export function useNotificationsQuery() {
  return useQuery({
    queryKey: ['notifications'],
    queryFn: async () => {
      try {
        const { data } = await apiClient.get<NotificationItem[]>('/notifications');
        await cacheNotifications(data);
        return data;
      } catch (err) {
        const cached = await loadCachedNotifications();
        if (cached.length > 0) {
          return cached;
        }
        throw err;
      }
    },
  });
}

export function useRequestOtpMutation() {
  return useMutation({
    mutationFn: async (phone: string) => {
      const { data } = await apiClient.post<{ message: string; expiresInSeconds: number }>(
        '/auth/otp/request',
        { phone },
      );
      return data;
    },
  });
}

export function usePhoneLoginMutation() {
  return useMutation({
    mutationFn: async (phone: string) => {
      const { data } = await apiClient.post<AuthTokensResponse>('/auth/phone-login', { phone });
      return data;
    },
  });
}

export function useVerifyOtpMutation() {
  return useMutation({
    mutationFn: async (payload: { phone: string; code: string }) => {
      const { data } = await apiClient.post<AuthTokensResponse>('/auth/otp/verify', payload);
      return data;
    },
  });
}

export function useUpdateProfileMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      fullName?: string;
      gender?: 'male' | 'female' | 'other';
      avatarUrl?: string;
      language?: 'en' | 'am';
    }) => {
      const { data } = await apiClient.patch<UserSummary>('/users/me', payload);
      await useAuthStore.getState().setUser(data);
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['me'] });
    },
  });
}

export function useCreateTripMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      pickupLabel: string;
      pickupLat: number;
      pickupLng: number;
      destLabel: string;
      destLat: number;
      destLng: number;
      departAt: string;
      seatsTotal: number;
      estimatedFareEtb?: number;
      notes?: string;
      womenOnly?: boolean;
      canBook?: boolean;
    }) => {
      const { data } = await apiClient.post<{
        trip: TripDetail;
        suggestedMatches: SearchTripResult[];
      }>('/trips', payload);
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['trips'] });
    },
  });
}

export function useTripActionMutation(tripId: string) {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ['trip', tripId] });
    void qc.invalidateQueries({ queryKey: ['trips'] });
  };

  return {
    requestJoin: useMutation({
      mutationFn: async () => (await apiClient.post(`/trips/${tripId}/requests`)).data,
      onSuccess: invalidate,
    }),
    acceptMember: useMutation({
      mutationFn: async (userId: string) =>
        (await apiClient.post(`/trips/${tripId}/members/${userId}/accept`)).data,
      onSuccess: invalidate,
    }),
    rejectMember: useMutation({
      mutationFn: async (userId: string) =>
        (await apiClient.post(`/trips/${tripId}/members/${userId}/reject`)).data,
      onSuccess: invalidate,
    }),
    removeMember: useMutation({
      mutationFn: async (userId: string) =>
        (await apiClient.delete(`/trips/${tripId}/members/${userId}`)).data,
      onSuccess: invalidate,
    }),
    leaveTrip: useMutation({
      mutationFn: async () => (await apiClient.post(`/trips/${tripId}/leave`)).data,
      onSuccess: invalidate,
    }),
    cancelTrip: useMutation({
      mutationFn: async () => (await apiClient.post(`/trips/${tripId}/cancel`)).data,
      onSuccess: invalidate,
    }),
    claimBooker: useMutation({
      mutationFn: async () => (await apiClient.post(`/trips/${tripId}/book-intent`)).data,
      onSuccess: invalidate,
    }),
    setFare: useMutation({
      mutationFn: async (finalFareEtb: number) =>
        (await apiClient.put(`/trips/${tripId}/fare`, { finalFareEtb })).data,
      onSuccess: invalidate,
    }),
    confirmShare: useMutation({
      mutationFn: async () => (await apiClient.post(`/trips/${tripId}/confirm-share`)).data,
      onSuccess: invalidate,
    }),
    markBooked: useMutation({
      mutationFn: async (details?: {
        rideApp?: string;
        carModel?: string;
        carColor?: string;
        plateNumber?: string;
      }) => (await apiClient.post(`/trips/${tripId}/mark-booked`, details ?? {})).data,
      onSuccess: invalidate,
    }),
    updateRideDetails: useMutation({
      mutationFn: async (details: {
        rideApp?: string;
        carModel?: string;
        carColor?: string;
        plateNumber?: string;
      }) => (await apiClient.patch(`/trips/${tripId}/ride-details`, details)).data,
      onSuccess: invalidate,
    }),
    updateTrip: useMutation({
      mutationFn: async (payload: {
        departAt?: string;
        seatsTotal?: number;
        estimatedFareEtb?: number;
        notes?: string;
        womenOnly?: boolean;
      }) => (await apiClient.patch(`/trips/${tripId}`, payload)).data,
      onSuccess: invalidate,
    }),
    markPaid: useMutation({
      mutationFn: async (input: { userId: string; paymentMethod?: 'cash' | 'mobile_money' }) =>
        (
          await apiClient.post(`/trips/${tripId}/members/${input.userId}/paid`, {
            ...(input.paymentMethod ? { paymentMethod: input.paymentMethod } : {}),
          })
        ).data,
      onSuccess: invalidate,
    }),
    markNoShow: useMutation({
      mutationFn: async (userId: string) =>
        (await apiClient.post(`/trips/${tripId}/members/${userId}/no-show`)).data,
      onSuccess: invalidate,
    }),
    completeTrip: useMutation({
      mutationFn: async () => (await apiClient.post(`/trips/${tripId}/complete`)).data,
      onSuccess: invalidate,
    }),
  };
}

export function useSavedPlacesQuery() {
  const accessToken = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: ['commute', 'places'],
    enabled: Boolean(accessToken),
    queryFn: async () => {
      try {
        const { data } = await apiClient.get<SavedPlace[]>('/commute/places');
        await cacheSavedPlaces(data);
        return data;
      } catch (err) {
        const cached = await loadCachedSavedPlaces();
        if (cached.length > 0) {
          return cached;
        }
        throw err;
      }
    },
  });
}

export function useCreateSavedPlaceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      name: string;
      label: string;
      lat: number;
      lng: number;
      icon: SavedPlaceIcon;
    }) => {
      const { data } = await apiClient.post<SavedPlace>('/commute/places', payload);
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['commute', 'places'] });
    },
  });
}

export function useDeleteSavedPlaceMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/commute/places/${id}`);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['commute', 'places'] });
    },
  });
}

export function useCommuteAlertsQuery() {
  const accessToken = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: ['commute', 'alerts'],
    enabled: Boolean(accessToken),
    queryFn: async () => {
      try {
        const { data } = await apiClient.get<CommuteAlert[]>('/commute/alerts');
        await cacheCommuteAlerts(data);
        return data;
      } catch (err) {
        const cached = await loadCachedCommuteAlerts();
        if (cached.length > 0) {
          return cached;
        }
        throw err;
      }
    },
  });
}

export function useCreateCommuteAlertMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      pickupLabel: string;
      pickupLat: number;
      pickupLng: number;
      destLabel: string;
      destLat: number;
      destLng: number;
      pickupRadiusM?: number;
      destRadiusM?: number;
      womenOnly?: boolean;
    }) => {
      const { data } = await apiClient.post<CommuteAlert>('/commute/alerts', payload);
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['commute', 'alerts'] });
    },
  });
}

export function useToggleCommuteAlertMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { id: string; isActive: boolean }) => {
      const { data } = await apiClient.patch<CommuteAlert>(`/commute/alerts/${payload.id}`, {
        isActive: payload.isActive,
      });
      return data;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['commute', 'alerts'] });
    },
  });
}

export function useDeleteCommuteAlertMutation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/commute/alerts/${id}`);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['commute', 'alerts'] });
    },
  });
}
