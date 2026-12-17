import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { colors } from '../theme';

interface AvatarProps {
  name: string | null;
  uri?: string | null;
  size?: number;
  ringColor?: string;
}

export function Avatar({ name, uri, size = 44, ringColor }: AvatarProps) {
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

const styles = StyleSheet.create({
  fallback: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1.5,
    borderColor: '#C5E6D9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: colors.primaryDark,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
});
