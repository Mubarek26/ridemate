import { useMemo } from 'react';
import { Platform, StyleSheet, TextStyle, useColorScheme, ViewStyle } from 'react-native';
import { useThemeStore } from '../store/themeStore';

export interface ThemeColors {
  primary: string;
  primaryDark: string;
  primaryVibrant: string;
  primaryLight: string;
  primarySoft: string;
  primaryBorder: string;
  accent: string;
  accentDark: string;
  accentLight: string;
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  danger: string;
  dangerLight: string;
  success: string;
  successLight: string;
  warning: string;
  warningLight: string;
  white: string;
  heroBg: string;
  heroGlow: string;
  isDark: boolean;
}

export const lightColors: ThemeColors = {
  primary: '#0D6E52',
  primaryDark: '#064E3B',
  primaryVibrant: '#10B981',
  primaryLight: '#E8F5F0',
  primarySoft: '#F2FAF7',
  primaryBorder: '#CBE7DC',
  accent: '#F59E0B',
  accentDark: '#B45309',
  accentLight: '#FEF3C7',
  background: '#F4F7F5',
  surface: '#FFFFFF',
  surfaceMuted: '#EDF2EF',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#64748B',
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  success: '#15803D',
  successLight: '#DCFCE7',
  warning: '#B45309',
  warningLight: '#FEF3C7',
  white: '#FFFFFF',
  heroBg: '#064E3B',
  heroGlow: '#0D6E52',
  isDark: false,
};

export const darkColors: ThemeColors = {
  primary: '#10B981',
  primaryDark: '#6EE7B7',
  primaryVibrant: '#34D399',
  primaryLight: '#133329',
  primarySoft: '#0F251E',
  primaryBorder: '#1E4D3E',
  accent: '#FBBF24',
  accentDark: '#FDE68A',
  accentLight: '#3B2B0B',
  background: '#0A100E',
  surface: '#121C19',
  surfaceMuted: '#1A2723',
  text: '#F1F5F9',
  textSecondary: '#CBD5E1',
  textMuted: '#94A3B8',
  border: '#243530',
  borderStrong: '#334B44',
  danger: '#F87171',
  dangerLight: '#3B181A',
  success: '#4ADE80',
  successLight: '#123322',
  warning: '#FBBF24',
  warningLight: '#3B2B0B',
  white: '#FFFFFF',
  heroBg: '#091A15',
  heroGlow: '#0D6E52',
  isDark: true,
};

// Keep legacy static export for places that don't subscribe to dynamic theme
export const colors = lightColors;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 10,
  md: 14,
  lg: 18,
  xl: 24,
  full: 9999,
};

export const touchTarget = {
  minHeight: 44,
  minWidth: 44,
};

export const shadows: Record<'sm' | 'md' | 'lg' | 'primary', ViewStyle> = {
  sm: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  md: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  lg: {
    shadowColor: '#064E3B',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.14,
    shadowRadius: 20,
    elevation: 8,
  },
  primary: {
    shadowColor: '#0D6E52',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
    elevation: 5,
  },
};

export const webNoOutlineStyle: TextStyle | undefined =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;

export function useTheme(): { colors: ThemeColors; isDark: boolean } {
  const mode = useThemeStore((s) => s.mode);
  const systemScheme = useColorScheme();
  const isDark = mode === 'dark' || (mode === 'system' && systemScheme === 'dark');
  return useMemo(
    () => ({
      colors: isDark ? darkColors : lightColors,
      isDark,
    }),
    [isDark],
  );
}

export function useThemedStyles<T extends StyleSheet.NamedStyles<T>>(
  factory: (theme: ThemeColors) => T,
): T {
  const { colors: themeColors } = useTheme();
  return useMemo(() => StyleSheet.create(factory(themeColors)), [factory, themeColors]);
}
