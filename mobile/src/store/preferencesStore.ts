import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

const PREFERENCES_KEY = 'ridemate_preferences_v1';

export interface AppPreferences {
  hapticsEnabled: boolean;
  inAppToasts: boolean;
  chatAlerts: boolean;
  tripAlerts: boolean;
  commuteAlerts: boolean;
}

const DEFAULT_PREFERENCES: AppPreferences = {
  hapticsEnabled: true,
  inAppToasts: true,
  chatAlerts: true,
  tripAlerts: true,
  commuteAlerts: true,
};

interface PreferencesState extends AppPreferences {
  hydrated: boolean;
  pendingOutboxCount: number;
  hydrate: () => Promise<void>;
  updatePreference: <K extends keyof AppPreferences>(key: K, value: AppPreferences[K]) => Promise<void>;
  setPendingOutboxCount: (count: number) => void;
}

export const usePreferencesStore = create<PreferencesState>((set, get) => ({
  ...DEFAULT_PREFERENCES,
  hydrated: false,
  pendingOutboxCount: 0,

  hydrate: async () => {
    try {
      const raw = await AsyncStorage.getItem(PREFERENCES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<AppPreferences>;
        set({
          ...DEFAULT_PREFERENCES,
          ...parsed,
          hydrated: true,
        });
        return;
      }
    } catch {
      // Ignore storage read errors
    }
    set({ hydrated: true });
  },

  updatePreference: async (key, value) => {
    set({ [key]: value } as Pick<PreferencesState, typeof key>);
    try {
      const state = get();
      const payload: AppPreferences = {
        hapticsEnabled: state.hapticsEnabled,
        inAppToasts: state.inAppToasts,
        chatAlerts: state.chatAlerts,
        tripAlerts: state.tripAlerts,
        commuteAlerts: state.commuteAlerts,
      };
      await AsyncStorage.setItem(PREFERENCES_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage write errors
    }
  },

  setPendingOutboxCount: (pendingOutboxCount) => set({ pendingOutboxCount }),
}));

export function shouldShowNotificationCategory(
  type: string,
  prefs: Pick<AppPreferences, 'inAppToasts' | 'chatAlerts' | 'tripAlerts' | 'commuteAlerts'>,
): boolean {
  if (!prefs.inAppToasts) {
    return false;
  }
  if (type === 'new_message') {
    return prefs.chatAlerts;
  }
  if (type === 'route_alert' || type === 'trip_match') {
    return prefs.commuteAlerts;
  }
  return prefs.tripAlerts;
}
