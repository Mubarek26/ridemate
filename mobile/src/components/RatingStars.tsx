import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, spacing, touchTarget } from '../theme';

interface RatingStarsProps {
  value: number;
  onChange?: (score: number) => void;
  size?: number;
}

export function RatingStars({ value, onChange, size = 20 }: RatingStarsProps) {
  const stars = [1, 2, 3, 4, 5];

  if (!onChange) {
    return (
      <View style={styles.row}>
        <Text style={[styles.starFilled, { fontSize: size }]}>★</Text>
        <Text style={styles.valueText}>{value > 0 ? value.toFixed(1) : '—'}</Text>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      {stars.map((star) => (
        <TouchableOpacity
          key={star}
          onPress={() => onChange(star)}
          style={styles.starButton}
          accessibilityRole="button"
          accessibilityLabel={`${star} stars`}
        >
          <Text
            style={[
              star <= value ? styles.starFilled : styles.starEmpty,
              { fontSize: size + 8 },
            ]}
          >
            ★
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starButton: {
    minWidth: touchTarget.minWidth,
    minHeight: touchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starFilled: {
    color: colors.accent,
  },
  starEmpty: {
    color: colors.border,
  },
  valueText: {
    marginLeft: spacing.xs,
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
});
