import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { ThemeColors, useTheme, useThemedStyles } from '../theme';

interface AvatarProps {
  name: string | null;
  uri?: string | null;
  size?: number;
  ringColor?: string;
}

export function Avatar({ name, uri, size = 44, ringColor }: AvatarProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const initials = (name ?? '?')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const ringStyle = ringColor
    ? { borderWidth: 2, borderColor: ringColor }
    : undefined;

  if (uri) {
    return (
      <Image
        source={{ uri }}
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.surfaceMuted,
          },
          ringStyle,
        ]}
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: size / 2 },
        ringStyle,
      ]}
    >
      <Text style={[styles.initials, { fontSize: Math.round(size * 0.37) }]}>
        {initials || '?'}
      </Text>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    fallback: {
      backgroundColor: theme.primaryLight,
      borderWidth: 1.5,
      borderColor: theme.primaryBorder,
      alignItems: 'center',
      justifyContent: 'center',
    },
    initials: {
      color: theme.primaryDark,
      fontWeight: '800',
      letterSpacing: 0.4,
    },
  });
