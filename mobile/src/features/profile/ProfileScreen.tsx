import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient } from '../../api/client';
import { useBlockedUsersQuery, useUpdateProfileMutation } from '../../api/hooks';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { SafetyTipsModal } from '../../components/SafetyTipsModal';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { colors, radius, spacing, touchTarget } from '../../theme';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Profile'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function ProfileScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setLanguage = useAuthStore((s) => s.setLanguage);
  const clearSession = useAuthStore((s) => s.clearSession);
  const refreshToken = useAuthStore((s) => s.refreshToken);
  const updateProfile = useUpdateProfileMutation();
  const blockedQuery = useBlockedUsersQuery();

  const [showSafety, setShowSafety] = useState(false);

  const switchLang = async (lang: 'en' | 'am') => {
    await setLanguage(lang);
    try {
      await updateProfile.mutateAsync({ language: lang });
    } catch {
      // Language already applied locally
    }
  };

  const handleUnblock = async (blockedId: string) => {
    await apiClient.delete(`/users/${blockedId}/block`);
    void qc.invalidateQueries({ queryKey: ['users', 'blocks'] });
  };

  const handleLogout = async () => {
    try {
      await apiClient.post('/auth/logout', { refreshToken });
    } catch {
      // Proceed with local sign-out even if offline
    }
    qc.clear();
    await clearSession();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <SafetyTipsModal visible={showSafety} onClose={() => setShowSafety(false)} />

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.heroHeader}>
          <View style={styles.profileRow}>
            <Avatar name={user?.fullName ?? null} uri={user?.avatarUrl} size={68} />
            <View style={styles.profileMeta}>
              <Text style={styles.name}>{user?.fullName ?? 'RideMate'}</Text>
              <Text style={styles.phone}>{user?.phone}</Text>
            </View>
            <TouchableOpacity
              style={styles.editPill}
              onPress={() => navigation.navigate('EditProfile')}
            >
              <Text style={styles.editPillText}>{t('profile.editProfile')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.statsCard}>
            <View style={styles.statCol}>
              <Text style={styles.statValue}>
                ★ {user && user.ratingCount > 0 ? user.ratingAvg.toFixed(1) : t('common.ratingNew')}
              </Text>
              <Text style={styles.statLabel}>{t('profile.ratingStat')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statValue}>{user?.tripsCompleted ?? 0}</Text>
              <Text style={styles.statLabel}>{t('profile.tripsStat')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <Text style={styles.statValue}>{user?.noShowCount ?? 0}</Text>
              <Text style={styles.statLabel}>{t('profile.noShowsStat')}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('profile.language')}</Text>
            <View style={styles.langRow}>
              {(['en', 'am'] as const).map((lang) => (
                <TouchableOpacity
                  key={lang}
                  onPress={() => void switchLang(lang)}
                  style={[styles.langBtn, i18n.language === lang && styles.langBtnActive]}
                >
                  <Text
                    style={[styles.langText, i18n.language === lang && styles.langTextActive]}
                  >
                    {lang === 'en' ? 'English' : 'አማርኛ'}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <View style={styles.card}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => navigation.navigate('SavedPlacesAlerts')}
            >
              <Text style={styles.menuText}>📍  {t('commute.screenTitle')}</Text>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => navigation.navigate('Notifications')}
            >
              <Text style={styles.menuText}>🔔  {t('profile.notifications')}</Text>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.menuItem, styles.menuItemLast]}
              onPress={() => setShowSafety(true)}
            >
              <Text style={styles.menuText}>🛡  {t('profile.safetyTips')}</Text>
              <Text style={styles.chevron}>›</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('profile.blockedUsers')}</Text>
            {(blockedQuery.data ?? []).length === 0 ? (
              <Text style={styles.muted}>{t('profile.noBlockedUsers')}</Text>
            ) : (
              (blockedQuery.data ?? []).map((b) => (
                <View key={b.id} style={styles.blockedRow}>
                  <Text style={styles.blockedName}>{b.fullName ?? 'RideMate'}</Text>
                  <TouchableOpacity
                    onPress={() => void handleUnblock(b.id)}
                    style={styles.unblockBtn}
                  >
                    <Text style={styles.unblockText}>{t('profile.unblock')}</Text>
                  </TouchableOpacity>
                </View>
              ))
            )}
          </View>

          <Button title={t('profile.logout')} variant="danger" onPress={() => void handleLogout()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
  },
  heroHeader: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl + spacing.md,
    borderBottomLeftRadius: radius.lg + 8,
    borderBottomRightRadius: radius.lg + 8,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  profileMeta: {
    flex: 1,
  },
  name: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.white,
  },
  phone: {
    fontSize: 13,
    color: colors.primaryLight,
    marginTop: 2,
  },
  editPill: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
  },
  editPillText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  body: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  statsCard: {
    marginTop: -spacing.xl,
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 3,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statDivider: {
    width: 1,
    backgroundColor: colors.surfaceMuted,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  card: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  langRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  langBtn: {
    flex: 1,
    minHeight: touchTarget.minHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  langText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  langTextActive: {
    color: colors.white,
  },
  menuItem: {
    minHeight: touchTarget.minHeight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuText: {
    fontSize: 15,
    fontWeight: '500',
    color: colors.text,
  },
  chevron: {
    fontSize: 22,
    color: colors.textMuted,
  },
  muted: {
    fontSize: 13,
    color: colors.textSecondary,
  },
  blockedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: touchTarget.minHeight,
  },
  blockedName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  unblockBtn: {
    minHeight: touchTarget.minHeight,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  unblockText: {
    color: colors.primary,
    fontWeight: '600',
  },
});
