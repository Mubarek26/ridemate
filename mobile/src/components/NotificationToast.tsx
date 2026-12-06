import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, spacing, touchTarget } from '../theme';
import { NotificationItem } from '../types/api';

interface NotificationToastProps {
  notification: NotificationItem | null;
  onPress: (item: NotificationItem) => void;
  onDismiss: () => void;
}

export function NotificationToast({ notification, onPress, onDismiss }: NotificationToastProps) {
  if (!notification) {
    return null;
  }

  return (
    <View style={styles.wrapper} pointerEvents="box-none">
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => onPress(notification)}
        style={styles.toast}
      >
        <View style={styles.dot} />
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
          <Text style={styles.closeText}>✕</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 44,
    left: spacing.md,
    right: spacing.md,
    zIndex: 1000,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primaryDark,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
  },
  textCol: {
    flex: 1,
  },
  title: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  body: {
    color: colors.primaryLight,
    fontSize: 12,
    marginTop: 2,
  },
  closeBtn: {
    minWidth: touchTarget.minWidth - 10,
    minHeight: touchTarget.minHeight - 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
});
