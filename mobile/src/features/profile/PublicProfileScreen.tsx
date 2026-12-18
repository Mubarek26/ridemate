import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient } from '../../api/client';
import { usePublicProfileQuery } from '../../api/hooks';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { ThemeColors, radius, shadows, spacing, useTheme, useThemedStyles } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'PublicProfile'>;

export function PublicProfileScreen({ route, navigation }: Props) {
  const { userId } = route.params;
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const qc = useQueryClient();
  const me = useAuthStore((s) => s.user);
  const profileQuery = usePublicProfileQuery(userId);
  const profile = profileQuery.data;

  const handleToggleBlock = async () => {
    if (!profile) {
      return;
    }
    if (profile.isBlockedByMe) {
      await apiClient.delete(`/users/${userId}/block`);
    } else {
      await apiClient.post(`/users/${userId}/block`);
    }
    void qc.invalidateQueries({ queryKey: ['user', userId] });
    void qc.invalidateQueries({ queryKey: ['users', 'blocks'] });
    void qc.invalidateQueries({ queryKey: ['trips'] });
  };

  if (!profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Avatar
            name={profile.fullName}
            uri={profile.avatarUrl}
            size={84}
            ringColor={colors.primaryLight}
          />
          <Text style={styles.name}>{profile.fullName ?? 'RideMate'}</Text>
          <Text style={styles.phone}>{profile.phone}</Text>
          {!profile.phoneVisible ? (
            <Text style={styles.hint}>{t('profile.phoneMaskedHint')}</Text>
          ) : null}

          <View style={styles.statsCard}>
            <View style={styles.statCol}>
              <View style={styles.statValRow}>
                <Ionicons name="star" size={15} color={colors.accent} />
                <Text style={styles.statValue}>
                  {profile.ratingCount > 0 ? profile.ratingAvg.toFixed(1) : t('common.ratingNew')}
                </Text>
              </View>
              <Text style={styles.statLabel}>{t('profile.ratingStat')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <View style={styles.statValRow}>
                <Ionicons name="car-sport" size={15} color={colors.primary} />
                <Text style={styles.statValue}>{profile.tripsCompleted}</Text>
              </View>
              <Text style={styles.statLabel}>{t('profile.tripsStat')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statCol}>
              <View style={styles.statValRow}>
                <Ionicons name="alert-circle-outline" size={15} color={colors.textMuted} />
                <Text style={styles.statValue}>{profile.noShowCount}</Text>
              </View>
              <Text style={styles.statLabel}>{t('profile.noShowsStat')}</Text>
            </View>
          </View>

          {profile.isFlagged ? (
            <View style={styles.flagBox}>
              <Text style={styles.flagText}>{t('common.flaggedWarning')}</Text>
            </View>
          ) : null}
        </View>

        {profile.phoneVisible && profile.id !== me?.id ? (
          <Button
            title={`${t('chat.call')} ${profile.phone}`}
            icon="call"
            onPress={() => void Linking.openURL(`tel:${profile.phone}`)}
          />
        ) : null}

        {profile.id !== me?.id ? (
          <>
            <Button
              title={t('profile.report')}
              icon="flag-outline"
              variant="outline"
              onPress={() =>
                navigation.navigate('ReportUser', {
                  reportedUserId: profile.id,
                  reportedName: profile.fullName,
                })
              }
            />
            <Button
              title={profile.isBlockedByMe ? t('profile.unblock') : t('profile.block')}
              icon={profile.isBlockedByMe ? 'checkmark-circle-outline' : 'ban-outline'}
              variant="danger"
              onPress={() => void handleToggleBlock()}
            />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    ...shadows.sm,
  },
  name: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
    marginTop: spacing.md,
  },
  phone: {
    fontSize: 15,
    color: colors.textSecondary,
    marginTop: 4,
  },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: spacing.xs,
    textAlign: 'center',
  },
  statsCard: {
    flexDirection: 'row',
    width: '100%',
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    marginTop: spacing.lg,
    borderWidth: 1,
    borderColor: colors.surfaceMuted,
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
    backgroundColor: colors.border,
  },
  statValue: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  statLabel: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  flagBox: {
    marginTop: spacing.md,
    backgroundColor: colors.dangerLight,
    padding: spacing.sm,
    borderRadius: radius.sm,
    width: '100%',
  },
  flagText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
});
