import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import i18n from '../i18n';
import { UserSummary } from '../types/api';

async function getSecretItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function setSecretItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function deleteSecretItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

const ACCESS_TOKEN_KEY = 'ridemate_access_token';
const REFRESH_TOKEN_KEY = 'ridemate_refresh_token';
const USER_STORAGE_KEY = 'ridemate_user';
const SAFETY_TIPS_SEEN_KEY = 'ridemate_safety_tips_seen';
const LANGUAGE_KEY = 'ridemate_language';

interface AuthState {
  hydrated: boolean;
  accessToken: string | null;
  refreshToken: string | null;
  user: UserSummary | null;
  safetyTipsSeen: boolean;
  isOffline: boolean;
  hydrate: () => Promise<void>;
  setSession: (accessToken: string, refreshToken: string, user: UserSummary) => Promise<void>;
  setUser: (user: UserSummary) => Promise<void>;
  setLanguage: (lang: 'en' | 'am') => Promise<void>;
  markSafetyTipsSeen: () => Promise<void>;
  setOffline: (offline: boolean) => void;
  clearSession: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  hydrated: false,
  accessToken: null,
  refreshToken: null,
  user: null,
  safetyTipsSeen: true,
  isOffline: false,

  hydrate: async () => {
    try {
      const [accessToken, refreshToken, userJson, safetySeen, savedLang] = await Promise.all([
        getSecretItem(ACCESS_TOKEN_KEY),
        getSecretItem(REFRESH_TOKEN_KEY),
        AsyncStorage.getItem(USER_STORAGE_KEY),
        AsyncStorage.getItem(SAFETY_TIPS_SEEN_KEY),
        AsyncStorage.getItem(LANGUAGE_KEY),
      ]);

      const parsedUser = userJson ? (JSON.parse(userJson) as UserSummary) : null;
      const lang =
        savedLang === 'am' || parsedUser?.language === 'am' ? 'am' : 'en';
      await i18n.changeLanguage(lang);

      set({
        hydrated: true,
        accessToken,
        refreshToken,
        user: parsedUser,
        safetyTipsSeen: safetySeen === 'true',
      });
    } catch {
      set({ hydrated: true });
    }
  },

  setSession: async (accessToken, refreshToken, user) => {
    await Promise.all([
      setSecretItem(ACCESS_TOKEN_KEY, accessToken),
      setSecretItem(REFRESH_TOKEN_KEY, refreshToken),
      AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user)),
    ]);
    if (user.language === 'en' || user.language === 'am') {
      await i18n.changeLanguage(user.language);
      await AsyncStorage.setItem(LANGUAGE_KEY, user.language);
    }
    set({ accessToken, refreshToken, user });
  },

  setUser: async (user) => {
    await AsyncStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    if (user.language === 'en' || user.language === 'am') {
      await i18n.changeLanguage(user.language);
      await AsyncStorage.setItem(LANGUAGE_KEY, user.language);
    }
    set({ user });
  },

  setLanguage: async (lang) => {
    await i18n.changeLanguage(lang);
    await AsyncStorage.setItem(LANGUAGE_KEY, lang);
    set((state) => ({
      user: state.user ? { ...state.user, language: lang } : null,
    }));
  },

  markSafetyTipsSeen: async () => {
    await AsyncStorage.setItem(SAFETY_TIPS_SEEN_KEY, 'true');
    set({ safetyTipsSeen: true });
  },

  setOffline: (isOffline) => set({ isOffline }),

  clearSession: async () => {
    await Promise.all([
      deleteSecretItem(ACCESS_TOKEN_KEY),
      deleteSecretItem(REFRESH_TOKEN_KEY),
      AsyncStorage.removeItem(USER_STORAGE_KEY),
    ]);
    set({ accessToken: null, refreshToken: null, user: null });
  },
}));
