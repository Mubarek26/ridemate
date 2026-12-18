import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient } from '../../api/client';
import { useBlockedUsersQuery, useUpdateProfileMutation } from '../../api/hooks';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { OfflineBanner } from '../../components/OfflineBanner';
import { SafetyTipsModal } from '../../components/SafetyTipsModal';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { usePreferencesStore } from '../../store/preferencesStore';
import { ThemeMode, useThemeStore } from '../../store/themeStore';
import {
  radius,
  shadows,
  spacing,
  ThemeColors,
  touchTarget,
  useTheme,
  useThemedStyles,
} from '../../theme';
import { showNotice } from '../../utils/dialog';
import { triggerHaptic } from '../../utils/haptics';
import { clearOfflineCaches } from '../../utils/offlineCache';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Profile'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function ProfileScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

  const user = useAuthStore((s) => s.user);
  const isOffline = useAuthStore((s) => s.isOffline);
  const setLanguage = useAuthStore((s) => s.setLanguage);
  const clearSession = useAuthStore((s) => s.clearSession);
  const refreshToken = useAuthStore((s) => s.refreshToken);

  const themeMode = useThemeStore((s) => s.mode);
  const setThemeMode = useThemeStore((s) => s.setMode);

  const hapticsEnabled = usePreferencesStore((s) => s.hapticsEnabled);
  const inAppToasts = usePreferencesStore((s) => s.inAppToasts);
  const chatAlerts = usePreferencesStore((s) => s.chatAlerts);
  const tripAlerts = usePreferencesStore((s) => s.tripAlerts);
  const commuteAlerts = usePreferencesStore((s) => s.commuteAlerts);
  const pendingOutboxCount = usePreferencesStore((s) => s.pendingOutboxCount);
  const updatePreference = usePreferencesStore((s) => s.updatePreference);

  const updateProfile = useUpdateProfileMutation();
  const blockedQuery = useBlockedUsersQuery();

  const [showSafety, setShowSafety] = useState(false);

  const switchLang = async (lang: 'en' | 'am') => {
    triggerHaptic('light');
    await setLanguage(lang);
    try {
      await updateProfile.mutateAsync({ language: lang });
    } catch {
      // Language already applied locally
    }
  };

  const handleSelectTheme = async (next: ThemeMode) => {
    triggerHaptic('light');
    await setThemeMode(next);
  };

  const handleClearCache = async () => {
    await clearOfflineCaches();
    showNotice({
      title: t('profile.offlineStorageTitle'),
      message: t('profile.cacheCleared'),
      buttonText: t('common.done'),
    });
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
      <OfflineBanner />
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
            <Text style={styles.sectionTitle}>{t('profile.appearance')}</Text>
            <View style={styles.langRow}>
              {(
                [
                  { key: 'system', label: t('profile.themeSystem'), icon: 'phone-portrait-outline' },
                  { key: 'light', label: t('profile.themeLight'), icon: 'sunny-outline' },
                  { key: 'dark', label: t('profile.themeDark'), icon: 'moon-outline' },
                ] as const
              ).map((opt) => {
                const active = themeMode === opt.key;
                return (
                  <TouchableOpacity
                    key={opt.key}
                    onPress={() => void handleSelectTheme(opt.key)}
                    style={[styles.themeBtn, active && styles.langBtnActive]}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={15}
                      color={active ? colors.white : colors.textSecondary}
                    />
                    <Text style={[styles.themeText, active && styles.langTextActive]} numberOfLines={1}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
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
            <Text style={styles.sectionTitle}>{t('profile.preferencesTitle')}</Text>
            {[
              {
                key: 'hapticsEnabled' as const,
                label: t('profile.prefHaptics'),
                value: hapticsEnabled,
              },
              {
                key: 'inAppToasts' as const,
                label: t('profile.prefToasts'),
                value: inAppToasts,
              },
              {
                key: 'chatAlerts' as const,
                label: t('profile.prefChatAlerts'),
                value: chatAlerts,
              },
              {
                key: 'tripAlerts' as const,
                label: t('profile.prefTripAlerts'),
                value: tripAlerts,
              },
              {
                key: 'commuteAlerts' as const,
                label: t('profile.prefCommuteAlerts'),
                value: commuteAlerts,
              },
            ].map((pref, idx, arr) => (
              <View
                key={pref.key}
                style={[styles.prefRow, idx === arr.length - 1 && styles.menuItemLast]}
              >
                <Text style={styles.prefLabel}>{pref.label}</Text>
                <Switch
                  value={pref.value}
                  onValueChange={(next) => {
                    triggerHaptic('light');
                    void updatePreference(pref.key, next);
                  }}
                  trackColor={{ true: colors.primary }}
                />
              </View>
            ))}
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
            <Text style={styles.sectionTitle}>{t('profile.offlineStorageTitle')}</Text>
            <View style={styles.offlineInfoRow}>
              <Ionicons
                name={isOffline ? 'cloud-offline-outline' : 'cloud-done-outline'}
                size={18}
                color={isOffline ? colors.warning : colors.success}
              />
              <Text style={styles.offlineStatusText}>
                {isOffline ? t('profile.offlineStatusOffline') : t('profile.offlineStatusOnline')}
              </Text>
            </View>
            {pendingOutboxCount > 0 ? (
              <Text style={styles.outboxText}>
                {t('profile.queuedMessagesCount', { count: pendingOutboxCount })}
              </Text>
            ) : null}
            <Button
              title={t('profile.clearCache')}
              icon="trash-outline"
              variant="outline"
              onPress={() => void handleClearCache()}
              style={styles.clearCacheBtn}
            />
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

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.heroBg,
    },
    scrollContent: {
      paddingBottom: spacing.xl,
      backgroundColor: theme.background,
      flexGrow: 1,
    },
    heroHeader: {
      backgroundColor: theme.heroBg,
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
      backgroundColor: theme.heroGlow,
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
      color: theme.white,
    },
    phone: {
      fontSize: 13,
      color: '#D1FAE5',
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
      color: theme.white,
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
      backgroundColor: theme.surface,
      borderRadius: radius.xl,
      paddingVertical: spacing.lg,
      borderWidth: 1,
      borderColor: theme.border,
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
      backgroundColor: theme.surfaceMuted,
    },
    statValue: {
      fontSize: 18,
      fontWeight: '800',
      color: theme.text,
    },
    statLabel: {
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 3,
    },
    card: {
      backgroundColor: theme.surface,
      padding: spacing.lg,
      borderRadius: radius.lg,
      borderWidth: 1,
      borderColor: theme.border,
      ...shadows.sm,
    },
    sectionTitle: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.textSecondary,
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
      borderColor: theme.border,
      backgroundColor: theme.background,
      alignItems: 'center',
      justifyContent: 'center',
    },
    themeBtn: {
      flex: 1,
      flexDirection: 'row',
      gap: 5,
      minHeight: touchTarget.minHeight,
      borderRadius: radius.md,
      borderWidth: 1.5,
      borderColor: theme.border,
      backgroundColor: theme.background,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
    },
    themeText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.text,
    },
    langBtnActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
      ...shadows.primary,
    },
    langText: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.text,
    },
    langTextActive: {
      color: theme.white,
    },
    prefRow: {
      minHeight: touchTarget.minHeight,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      borderBottomWidth: 1,
      borderBottomColor: theme.surfaceMuted,
      paddingVertical: 4,
    },
    prefLabel: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: theme.text,
      paddingRight: spacing.sm,
    },
    menuItem: {
      minHeight: touchTarget.minHeight + 6,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderBottomWidth: 1,
      borderBottomColor: theme.surfaceMuted,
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
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    menuText: {
      fontSize: 15,
      fontWeight: '600',
      color: theme.text,
    },
    offlineInfoRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.xs,
    },
    offlineStatusText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '600',
      color: theme.text,
    },
    outboxText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.warning,
      marginBottom: spacing.sm,
    },
    clearCacheBtn: {
      marginTop: spacing.sm,
    },
    muted: {
      fontSize: 13,
      color: theme.textSecondary,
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
      color: theme.text,
    },
    unblockBtn: {
      minHeight: touchTarget.minHeight,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    unblockText: {
      color: theme.primary,
      fontWeight: '700',
    },
  });
