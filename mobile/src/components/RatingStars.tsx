import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { spacing, ThemeColors, touchTarget, useTheme, useThemedStyles } from '../theme';
import { triggerHaptic } from '../utils/haptics';

interface RatingStarsProps {
  value: number;
  onChange?: (score: number) => void;
  size?: number;
}

export function RatingStars({ value, onChange, size = 20 }: RatingStarsProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const stars = [1, 2, 3, 4, 5];

  if (!onChange) {
    return (
      <View style={styles.row}>
        <Ionicons name="star" size={size} color={colors.accent} />
        <Text style={styles.valueText}>{value > 0 ? value.toFixed(1) : '—'}</Text>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      {stars.map((star) => {
        const filled = star <= value;
        return (
          <TouchableOpacity
            key={star}
            onPress={() => {
              triggerHaptic('light');
              onChange(star);
            }}
            style={styles.starButton}
            accessibilityRole="button"
            accessibilityLabel={`${star} stars`}
          >
            <Ionicons
              name={filled ? 'star' : 'star-outline'}
              size={size + 8}
              color={filled ? colors.accent : colors.borderStrong}
            />
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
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
    valueText: {
      marginLeft: spacing.xs,
      fontSize: 14,
      fontWeight: '700',
      color: theme.text,
    },
  });
