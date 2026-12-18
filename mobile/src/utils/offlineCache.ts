import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiClient } from '../api/client';
import { usePreferencesStore } from '../store/preferencesStore';
import {
  ChatMessage,
  CommuteAlert,
  NotificationItem,
  PlaceSuggestion,
  SavedPlace,
  SearchTripResult,
  TripDetail,
} from '../types/api';

const LAST_SEARCH_KEY = 'ridemate_cache_last_search';
const MY_TRIPS_CACHE_KEY = 'ridemate_cache_my_trips';
const NEARBY_CACHE_KEY = 'ridemate_cache_nearby';
const TRIP_DETAILS_CACHE_KEY = 'ridemate_cache_trip_details_v1';
const TRIP_MESSAGES_CACHE_KEY = 'ridemate_cache_trip_messages_v1';
const SAVED_PLACES_CACHE_KEY = 'ridemate_cache_saved_places';
const COMMUTE_ALERTS_CACHE_KEY = 'ridemate_cache_commute_alerts';
const NOTIFICATIONS_CACHE_KEY = 'ridemate_cache_notifications';
const CHAT_QUEUE_KEY = 'ridemate_chat_outbox';
const RECENT_PLACES_KEY = 'ridemate_recent_places';

export interface QueuedChatMessage {
  localId: string;
  tripId: string;
  body: string;
  createdAt: string;
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore cache write errors
  }
}

export async function cacheSearchResults(results: SearchTripResult[]): Promise<void> {
  await writeJson(LAST_SEARCH_KEY, results);
}

export async function loadCachedSearchResults(): Promise<SearchTripResult[]> {
  return readJson<SearchTripResult[]>(LAST_SEARCH_KEY, []);
}

export async function cacheNearbyTrips(results: SearchTripResult[]): Promise<void> {
  await writeJson(NEARBY_CACHE_KEY, results);
}

export async function loadCachedNearbyTrips(): Promise<SearchTripResult[]> {
  return readJson<SearchTripResult[]>(NEARBY_CACHE_KEY, []);
}

export async function cacheMyTrips(trips: TripDetail[]): Promise<void> {
  await writeJson(MY_TRIPS_CACHE_KEY, trips);
}

export async function loadCachedMyTrips(): Promise<TripDetail[]> {
  return readJson<TripDetail[]>(MY_TRIPS_CACHE_KEY, []);
}

export async function cacheTripDetail(trip: TripDetail): Promise<void> {
  const existing = await readJson<Record<string, TripDetail>>(TRIP_DETAILS_CACHE_KEY, {});
  const keys = Object.keys(existing);
  if (keys.length >= 25 && !existing[trip.id]) {
    delete existing[keys[0]];
  }
  existing[trip.id] = trip;
  await writeJson(TRIP_DETAILS_CACHE_KEY, existing);
}

export async function loadCachedTripDetail(tripId: string): Promise<TripDetail | null> {
  const existing = await readJson<Record<string, TripDetail>>(TRIP_DETAILS_CACHE_KEY, {});
  return existing[tripId] ?? null;
}

export async function cacheTripMessages(
  tripId: string,
  data: { messages: ChatMessage[]; nextCursor: string | null },
): Promise<void> {
  const existing = await readJson<
    Record<string, { messages: ChatMessage[]; nextCursor: string | null }>
  >(TRIP_MESSAGES_CACHE_KEY, {});
  const keys = Object.keys(existing);
  if (keys.length >= 20 && !existing[tripId]) {
    delete existing[keys[0]];
  }
  existing[tripId] = {
    messages: data.messages.slice(0, 60),
    nextCursor: data.nextCursor,
  };
  await writeJson(TRIP_MESSAGES_CACHE_KEY, existing);
}

export async function loadCachedTripMessages(
  tripId: string,
): Promise<{ messages: ChatMessage[]; nextCursor: string | null } | null> {
  const existing = await readJson<
    Record<string, { messages: ChatMessage[]; nextCursor: string | null }>
  >(TRIP_MESSAGES_CACHE_KEY, {});
  return existing[tripId] ?? null;
}

export async function cacheSavedPlaces(places: SavedPlace[]): Promise<void> {
  await writeJson(SAVED_PLACES_CACHE_KEY, places);
}

export async function loadCachedSavedPlaces(): Promise<SavedPlace[]> {
  return readJson<SavedPlace[]>(SAVED_PLACES_CACHE_KEY, []);
}

export async function cacheCommuteAlerts(alerts: CommuteAlert[]): Promise<void> {
  await writeJson(COMMUTE_ALERTS_CACHE_KEY, alerts);
}

export async function loadCachedCommuteAlerts(): Promise<CommuteAlert[]> {
  return readJson<CommuteAlert[]>(COMMUTE_ALERTS_CACHE_KEY, []);
}

export async function cacheNotifications(items: NotificationItem[]): Promise<void> {
  await writeJson(NOTIFICATIONS_CACHE_KEY, items.slice(0, 60));
}

export async function loadCachedNotifications(): Promise<NotificationItem[]> {
  return readJson<NotificationItem[]>(NOTIFICATIONS_CACHE_KEY, []);
}

export async function refreshPendingOutboxCount(): Promise<number> {
  const all = await getAllQueuedMessages();
  usePreferencesStore.getState().setPendingOutboxCount(all.length);
  return all.length;
}

export async function getQueuedMessages(tripId: string): Promise<ChatMessage[]> {
  const all = await readJson<QueuedChatMessage[]>(CHAT_QUEUE_KEY, []);
  return all
    .filter((item) => item.tripId === tripId)
    .map((item) => ({
      id: item.localId,
      tripId: item.tripId,
      senderId: null,
      senderName: null,
      senderAvatarUrl: null,
      body: item.body,
      type: 'text',
      createdAt: item.createdAt,
      pendingOffline: true,
    }));
}

export async function enqueueOfflineMessage(item: QueuedChatMessage): Promise<void> {
  const all = await readJson<QueuedChatMessage[]>(CHAT_QUEUE_KEY, []);
  all.push(item);
  await writeJson(CHAT_QUEUE_KEY, all);
  usePreferencesStore.getState().setPendingOutboxCount(all.length);
}

export async function removeQueuedMessage(localId: string): Promise<void> {
  const all = await readJson<QueuedChatMessage[]>(CHAT_QUEUE_KEY, []);
  const filtered = all.filter((m) => m.localId !== localId);
  await writeJson(CHAT_QUEUE_KEY, filtered);
  usePreferencesStore.getState().setPendingOutboxCount(filtered.length);
}

export async function getAllQueuedMessages(): Promise<QueuedChatMessage[]> {
  return readJson<QueuedChatMessage[]>(CHAT_QUEUE_KEY, []);
}

let flushInProgress = false;

export async function flushAllQueuedMessages(): Promise<string[]> {
  if (flushInProgress) {
    return [];
  }
  flushInProgress = true;
  const flushedTripIds = new Set<string>();
  try {
    const all = await getAllQueuedMessages();
    for (const msg of all) {
      try {
        await apiClient.post<ChatMessage>(`/trips/${msg.tripId}/messages`, {
          body: msg.body,
        });
        await removeQueuedMessage(msg.localId);
        flushedTripIds.add(msg.tripId);
      } catch {
        // Stop early on connectivity failure; retry next reconnect
        break;
      }
    }
    return Array.from(flushedTripIds);
  } finally {
    flushInProgress = false;
  }
}

export async function clearOfflineCaches(): Promise<void> {
  try {
    await AsyncStorage.multiRemove([
      LAST_SEARCH_KEY,
      MY_TRIPS_CACHE_KEY,
      NEARBY_CACHE_KEY,
      TRIP_DETAILS_CACHE_KEY,
      TRIP_MESSAGES_CACHE_KEY,
      SAVED_PLACES_CACHE_KEY,
      COMMUTE_ALERTS_CACHE_KEY,
      NOTIFICATIONS_CACHE_KEY,
      RECENT_PLACES_KEY,
    ]);
  } catch {
    // Ignore cache clear error
  }
}

export async function getRecentPlaces(): Promise<PlaceSuggestion[]> {
  return readJson<PlaceSuggestion[]>(RECENT_PLACES_KEY, []);
}

export async function saveRecentPlace(place: PlaceSuggestion): Promise<void> {
  const existing = await getRecentPlaces();
  const normalizedName = place.name.trim().toLowerCase();
  const filtered = existing.filter(
    (p) => p.name.trim().toLowerCase() !== normalizedName,
  );
  const updated: PlaceSuggestion[] = [
    { ...place, source: 'recent' as const },
    ...filtered,
  ].slice(0, 8);
  await writeJson(RECENT_PLACES_KEY, updated);
}
