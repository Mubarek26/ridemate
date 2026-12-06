import AsyncStorage from '@react-native-async-storage/async-storage';
import { ChatMessage, PlaceSuggestion, SearchTripResult, TripDetail } from '../types/api';

const LAST_SEARCH_KEY = 'ridemate_cache_last_search';
const MY_TRIPS_CACHE_KEY = 'ridemate_cache_my_trips';
const NEARBY_CACHE_KEY = 'ridemate_cache_nearby';
const CHAT_QUEUE_KEY = 'ridemate_chat_outbox';
const RECENT_PLACES_KEY = 'ridemate_recent_places';

export interface QueuedChatMessage {
  localId: string;
  tripId: string;
  body: string;
  createdAt: string;
}

export async function cacheSearchResults(results: SearchTripResult[]): Promise<void> {
  try {
    await AsyncStorage.setItem(LAST_SEARCH_KEY, JSON.stringify(results));
  } catch {
    // Ignore cache write errors
  }
}

export async function loadCachedSearchResults(): Promise<SearchTripResult[]> {
  try {
    const raw = await AsyncStorage.getItem(LAST_SEARCH_KEY);
    return raw ? (JSON.parse(raw) as SearchTripResult[]) : [];
  } catch {
    return [];
  }
}

export async function cacheNearbyTrips(results: SearchTripResult[]): Promise<void> {
  try {
    await AsyncStorage.setItem(NEARBY_CACHE_KEY, JSON.stringify(results));
  } catch {
    // Ignore cache write errors
  }
}

export async function loadCachedNearbyTrips(): Promise<SearchTripResult[]> {
  try {
    const raw = await AsyncStorage.getItem(NEARBY_CACHE_KEY);
    return raw ? (JSON.parse(raw) as SearchTripResult[]) : [];
  } catch {
    return [];
  }
}

export async function cacheMyTrips(trips: TripDetail[]): Promise<void> {
  try {
    await AsyncStorage.setItem(MY_TRIPS_CACHE_KEY, JSON.stringify(trips));
  } catch {
    // Ignore cache write errors
  }
}

export async function loadCachedMyTrips(): Promise<TripDetail[]> {
  try {
    const raw = await AsyncStorage.getItem(MY_TRIPS_CACHE_KEY);
    return raw ? (JSON.parse(raw) as TripDetail[]) : [];
  } catch {
    return [];
  }
}

export async function getQueuedMessages(tripId: string): Promise<ChatMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(CHAT_QUEUE_KEY);
    const all: QueuedChatMessage[] = raw ? (JSON.parse(raw) as QueuedChatMessage[]) : [];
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
  } catch {
    return [];
  }
}

export async function enqueueOfflineMessage(item: QueuedChatMessage): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(CHAT_QUEUE_KEY);
    const all: QueuedChatMessage[] = raw ? (JSON.parse(raw) as QueuedChatMessage[]) : [];
    all.push(item);
    await AsyncStorage.setItem(CHAT_QUEUE_KEY, JSON.stringify(all));
  } catch {
    // Ignore storage error
  }
}

export async function removeQueuedMessage(localId: string): Promise<void> {
  try {
    const raw = await AsyncStorage.getItem(CHAT_QUEUE_KEY);
    const all: QueuedChatMessage[] = raw ? (JSON.parse(raw) as QueuedChatMessage[]) : [];
    const filtered = all.filter((m) => m.localId !== localId);
    await AsyncStorage.setItem(CHAT_QUEUE_KEY, JSON.stringify(filtered));
  } catch {
    // Ignore storage error
  }
}

export async function getAllQueuedMessages(): Promise<QueuedChatMessage[]> {
  try {
    const raw = await AsyncStorage.getItem(CHAT_QUEUE_KEY);
    return raw ? (JSON.parse(raw) as QueuedChatMessage[]) : [];
  } catch {
    return [];
  }
}

export async function getRecentPlaces(): Promise<PlaceSuggestion[]> {
  try {
    const raw = await AsyncStorage.getItem(RECENT_PLACES_KEY);
    return raw ? (JSON.parse(raw) as PlaceSuggestion[]) : [];
  } catch {
    return [];
  }
}

export async function saveRecentPlace(place: PlaceSuggestion): Promise<void> {
  try {
    const existing = await getRecentPlaces();
    const normalizedName = place.name.trim().toLowerCase();
    const filtered = existing.filter(
      (p) => p.name.trim().toLowerCase() !== normalizedName,
    );
    const updated: PlaceSuggestion[] = [
      { ...place, source: 'recent' as const },
      ...filtered,
    ].slice(0, 8);
    await AsyncStorage.setItem(RECENT_PLACES_KEY, JSON.stringify(updated));
  } catch {
    // Ignore storage error
  }
}
