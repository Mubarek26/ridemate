import { Ionicons } from '@expo/vector-icons';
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
import { colors, radius, shadows, spacing, touchTarget } from '../../theme';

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
          <View style={styles.heroGlow} />
          <View style={styles.profileRow}>
            <Avatar
              name={user?.fullName ?? null}
              uri={user?.avatarUrl}
              size={68}
              ringColor="rgba(255,255,255,0.48)"
            />
            <View style={styles.profileMeta}>
              <Text style={styles.name}>{user?.fullName ?? 'RideMate'}</Text>
              <Text style={styles.phone}>{user?.phone}</Text>
            </View>
            <TouchableOpacity
              style={styles.editPill}
              onPress={() => navigation.navigate('EditProfile')}
            >
              <Ionicons name="create-outline" size={14} color={colors.white} />
              <Text style={styles.editPillText}>{t('profile.editProfile')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.statsCard}>
            <View style={styles.statCol}>
              <View style={styles.statValRow}>
                <Ionicons name="star" size={16} color={colors.accent} />
                <Text style={styles.statValue}>
                  {user && user.ratingCount > 0 ? user.ratingAvg.toFixed(1) : t('common.ratingNew')}
                </Text>
              </View>
              <Text style={styles.statLabel}>{t('profile.ratingStat')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <View style={styles.statValRow}>
                <Ionicons name="car-sport" size={16} color={colors.primary} />
                <Text style={styles.statValue}>{user?.tripsCompleted ?? 0}</Text>
              </View>
              <Text style={styles.statLabel}>{t('profile.tripsStat')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <View style={styles.statValRow}>
                <Ionicons name="alert-circle-outline" size={16} color={colors.textMuted} />
                <Text style={styles.statValue}>{user?.noShowCount ?? 0}</Text>
              </View>
              <Text style={styles.statLabel}>{t('profile.noShowsStat')}</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('profile.language')}</Text>
            <View style={styles.langRow}>
              {(['en', 'am'] as const).map((lang) => {
                const active = i18n.language === lang;
                return (
                  <TouchableOpacity
                    key={lang}
                    onPress={() => void switchLang(lang)}
                    style={[styles.langBtn, active && styles.langBtnActive]}
                  >
                    <Text style={[styles.langText, active && styles.langTextActive]}>
                      {lang === 'en' ? 'English' : 'አማርኛ'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.card}>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => navigation.navigate('SavedPlacesAlerts')}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBox}>
                  <Ionicons name="location-outline" size={18} color={colors.primaryDark} />
                </View>
                <Text style={styles.menuText}>{t('commute.screenTitle')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.menuItem}
              onPress={() => navigation.navigate('Notifications')}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBox}>
                  <Ionicons name="notifications-outline" size={18} color={colors.primaryDark} />
                </View>
                <Text style={styles.menuText}>{t('profile.notifications')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.menuItem, styles.menuItemLast]}
              onPress={() => setShowSafety(true)}
            >
              <View style={styles.menuLeft}>
                <View style={styles.menuIconBox}>
                  <Ionicons name="shield-checkmark-outline" size={18} color={colors.primaryDark} />
                </View>
                <Text style={styles.menuText}>{t('profile.safetyTips')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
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

          <Button
            title={t('profile.logout')}
            icon="log-out-outline"
            variant="danger"
            onPress={() => void handleLogout()}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.primaryDark,
  },
  scrollContent: {
    paddingBottom: spacing.xl,
    backgroundColor: colors.background,
    flexGrow: 1,
  },
  heroHeader: {
    backgroundColor: colors.primaryDark,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xxl + spacing.md,
    borderBottomLeftRadius: radius.xl + 6,
    borderBottomRightRadius: radius.xl + 6,
    overflow: 'hidden',
    position: 'relative',
  },
  heroGlow: {
    position: 'absolute',
    right: -40,
    top: -40,
    width: 170,
    height: 170,
    borderRadius: 85,
    backgroundColor: colors.primary,
    opacity: 0.7,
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
    fontSize: 21,
    fontWeight: '800',
    color: colors.white,
  },
  phone: {
    fontSize: 13,
    color: colors.primaryLight,
    marginTop: 2,
  },
  editPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 38,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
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
    borderRadius: radius.xl,
    paddingVertical: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.md,
  },
  statCol: {
    flex: 1,
    alignItems: 'center',
  },
  statValRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statDivider: {
    width: 1,
    backgroundColor: colors.surfaceMuted,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 3,
  },
  card: {
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: spacing.sm + 2,
  },
  langRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  langBtn: {
    flex: 1,
    minHeight: touchTarget.minHeight,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langBtnActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
    ...shadows.primary,
  },
  langText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  langTextActive: {
    color: colors.white,
  },
  menuItem: {
    minHeight: touchTarget.minHeight + 6,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  menuItemLast: {
    borderBottomWidth: 0,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  menuIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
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
    fontWeight: '700',
  },
});
