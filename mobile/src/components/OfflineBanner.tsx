import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, StyleSheet, Text } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { usePreferencesStore } from '../store/preferencesStore';
import { spacing, ThemeColors, useTheme, useThemedStyles } from '../theme';

export function OfflineBanner() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const isOffline = useAuthStore((s) => s.isOffline);
  const pendingOutboxCount = usePreferencesStore((s) => s.pendingOutboxCount);

  const wasOfflineRef = useRef(false);
  const [justReconnected, setJustReconnected] = useState(false);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isOffline) {
      wasOfflineRef.current = true;
      setJustReconnected(false);
      fadeAnim.setValue(1);
      return;
    }

    if (wasOfflineRef.current) {
      wasOfflineRef.current = false;
      setJustReconnected(true);
      fadeAnim.setValue(1);
      const timer = setTimeout(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }).start(() => setJustReconnected(false));
      }, 2600);
      return () => clearTimeout(timer);
    }
  }, [isOffline, fadeAnim]);

  if (!isOffline && !justReconnected) {
    return null;
  }

  if (justReconnected) {
    return (
      <Animated.View style={[styles.banner, styles.onlineBanner, { opacity: fadeAnim }]}>
        <Ionicons name="cloud-done-outline" size={16} color={colors.success} />
        <Text style={[styles.text, styles.onlineText]}>{t('common.backOnlineBanner')}</Text>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={[styles.banner, { opacity: fadeAnim }]}>
      <Ionicons name="cloud-offline-outline" size={16} color={colors.warning} />
      <Text style={styles.text}>
        {pendingOutboxCount > 0
          ? t('common.offlineBannerQueued', { count: pendingOutboxCount })
          : t('common.offlineBanner')}
      </Text>
    </Animated.View>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: theme.warningLight,
      paddingVertical: spacing.xs + 2,
      paddingHorizontal: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.accent,
    },
    onlineBanner: {
      backgroundColor: theme.successLight,
      borderBottomColor: theme.success,
    },
    text: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.warning,
      textAlign: 'center',
    },
    onlineText: {
      color: theme.success,
    },
  });
