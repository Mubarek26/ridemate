import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { radius, shadows, spacing, ThemeColors, touchTarget, useTheme, useThemedStyles } from '../theme';
import { triggerHaptic } from '../utils/haptics';

type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'danger';

interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  style?: ViewStyle;
}

export function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isDisabled = disabled || loading;
  const contentColor =
    variant === 'outline'
      ? colors.primary
      : variant === 'secondary'
        ? colors.primaryDark
        : colors.white;

  return (
    <TouchableOpacity
      activeOpacity={0.82}
      onPress={() => {
        triggerHaptic('light');
        onPress();
      }}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={title}
      style={[
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'outline' && styles.outline,
        variant === 'danger' && styles.danger,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={contentColor} />
      ) : (
        <View style={styles.contentRow}>
          {icon ? <Ionicons name={icon} size={18} color={contentColor} /> : null}
          <Text
            style={[
              styles.text,
              variant === 'outline' && styles.outlineText,
              variant === 'secondary' && styles.secondaryText,
            ]}
            numberOfLines={1}
          >
            {title}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    base: {
      minHeight: touchTarget.minHeight + 4,
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    contentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
    },
    primary: {
      backgroundColor: theme.primary,
      ...shadows.primary,
    },
    secondary: {
      backgroundColor: theme.primaryLight,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
    },
    outline: {
      backgroundColor: theme.surface,
      borderWidth: 1.5,
      borderColor: theme.primary,
    },
    danger: {
      backgroundColor: theme.danger,
      ...shadows.sm,
    },
    disabled: {
      opacity: 0.52,
      shadowOpacity: 0,
      elevation: 0,
    },
    text: {
      color: theme.white,
      fontSize: 15,
      fontWeight: '700',
      letterSpacing: 0.1,
    },
    outlineText: {
      color: theme.primary,
    },
    secondaryText: {
      color: theme.primaryDark,
    },
  });
