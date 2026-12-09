import { Platform, TextStyle } from 'react-native';

export const colors = {
  primary: '#0D6E52',
  primaryDark: '#094F3B',
  primaryLight: '#E6F4EF',
  accent: '#D97706',
  accentLight: '#FEF3C7',
  background: '#F7F9F8',
  surface: '#FFFFFF',
  surfaceMuted: '#EEF2F0',
  text: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  border: '#D1D5DB',
  danger: '#DC2626',
  dangerLight: '#FEE2E2',
  success: '#15803D',
  successLight: '#DCFCE7',
  warning: '#B45309',
  warningLight: '#FEF3C7',
  white: '#FFFFFF',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
};

export const touchTarget = {
  minHeight: 44,
  minWidth: 44,
};

export const webNoOutlineStyle: TextStyle | undefined =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : undefined;
