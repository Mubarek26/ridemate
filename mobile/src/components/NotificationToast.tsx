import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { radius, shadows, spacing, ThemeColors, touchTarget, useTheme, useThemedStyles } from '../theme';
import { NotificationItem } from '../types/api';

interface NotificationToastProps {
  notification: NotificationItem | null;
  onPress: (item: NotificationItem) => void;
  onDismiss: () => void;
}

export function NotificationToast({ notification, onPress, onDismiss }: NotificationToastProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  if (!notification) {
    return null;
  }

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <TouchableOpacity
        activeOpacity={0.92}
        onPress={() => onPress(notification)}
        style={styles.toast}
      >
        <View style={styles.iconCircle}>
          <Ionicons name="notifications" size={18} color={colors.accent} />
        </View>
        <View style={styles.textCol}>
          <Text style={styles.title} numberOfLines={1}>
            {notification.payload?.title ?? notification.type}
          </Text>
          <Text style={styles.body} numberOfLines={2}>
            {notification.payload?.body ?? ''}
          </Text>
        </View>
        <TouchableOpacity
          onPress={onDismiss}
          style={styles.closeBtn}
          accessibilityRole="button"
          accessibilityLabel="Dismiss notification"
        >
          <Ionicons name="close" size={18} color="#E8F5F0" />
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    wrapper: {
      position: 'absolute',
      top: 48,
      left: spacing.md,
      right: spacing.md,
      zIndex: 1000,
    },
    toast: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.heroBg,
      borderRadius: radius.lg,
      padding: spacing.md,
      gap: spacing.sm + 2,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.16)',
      ...shadows.lg,
    },
    iconCircle: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: 'rgba(245, 158, 11, 0.16)',
      alignItems: 'center',
      justifyContent: 'center',
    },
    textCol: {
      flex: 1,
    },
    title: {
      color: theme.white,
      fontSize: 14,
      fontWeight: '700',
    },
    body: {
      color: '#D1FAE5',
      fontSize: 12,
      marginTop: 2,
      lineHeight: 16,
    },
    closeBtn: {
      minWidth: touchTarget.minWidth - 10,
      minHeight: touchTarget.minHeight - 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
