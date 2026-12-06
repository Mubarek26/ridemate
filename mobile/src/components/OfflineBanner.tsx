import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';
import { useAuthStore } from '../store/authStore';
import { colors, spacing } from '../theme';

export function OfflineBanner() {
  const { t } = useTranslation();
  const isOffline = useAuthStore((s) => s.isOffline);

  if (!isOffline) {
    return null;
  }

  return (
    <View style={styles.banner}>
      <Text style={styles.text}>{t('common.offlineBanner')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    backgroundColor: colors.warningLight,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.accent,
  },
  text: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.warning,
    textAlign: 'center',
  },
});
