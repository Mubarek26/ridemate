import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type ThemeMode = 'system' | 'light' | 'dark';

const THEME_MODE_KEY = 'ridemate_theme_mode';

interface ThemeState {
  mode: ThemeMode;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  setMode: (mode: ThemeMode) => Promise<void>;
}

export const useThemeStore = create<ThemeState>((set) => ({
  mode: 'system',
  hydrated: false,

  hydrate: async () => {
    try {
      const saved = await AsyncStorage.getItem(THEME_MODE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') {
        set({ mode: saved, hydrated: true });
        return;
      }
    } catch {
      // Ignore storage read error
    }
    set({ hydrated: true });
  },

  setMode: async (mode) => {
    set({ mode });
    try {
      await AsyncStorage.setItem(THEME_MODE_KEY, mode);
    } catch {
      // Ignore storage write error
    }
  },
}));
