import { Platform, TextStyle, ViewStyle } from 'react-native';

export const colors = {
  primary: '#0D6E52',
  primaryDark: '#064E3B',
  primaryVibrant: '#10B981',
  primaryLight: '#E8F5F0',
  primarySoft: '#F2FAF7',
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
