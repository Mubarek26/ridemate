import { Ionicons } from '@expo/vector-icons';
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
      <Ionicons name="cloud-offline-outline" size={16} color={colors.warning} />
      <Text style={styles.text}>{t('common.offlineBanner')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.warningLight,
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: '#FDE68A',
  },
  text: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.warning,
    textAlign: 'center',
  },
});
