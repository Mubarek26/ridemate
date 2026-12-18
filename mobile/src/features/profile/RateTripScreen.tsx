import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient, getApiErrorMessage } from '../../api/client';
import { useTripDetailsQuery } from '../../api/hooks';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { RatingStars } from '../../components/RatingStars';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { ThemeColors, radius, spacing, touchTarget, useThemedStyles } from '../../theme';

type Props = NativeStackScreenProps<RootStackParamList, 'RateTrip'>;

interface PeerDraft {
  score: number;
  tags: string[];
  comment: string;
}

const TAG_KEYS = ['onTime', 'friendly', 'clearCommunication', 'paidPromptly'] as const;

export function RateTripScreen({ route, navigation }: Props) {
  const { tripId } = route.params;
  const { t } = useTranslation();
  const styles = useThemedStyles(createStyles);
  const me = useAuthStore((s) => s.user);
  const tripQuery = useTripDetailsQuery(tripId);

  const [drafts, setDrafts] = useState<Record<string, PeerDraft>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const peers = (tripQuery.data?.members ?? []).filter(
    (m) => (m.status === 'joined' || m.status === 'no_show') && m.userId !== me?.id,
  );

  const getDraft = (userId: string): PeerDraft =>
    drafts[userId] ?? { score: 5, tags: [], comment: '' };

  const updateDraft = (userId: string, patch: Partial<PeerDraft>) => {
    setDrafts((prev) => ({
      ...prev,
      [userId]: { ...getDraft(userId), ...patch },
    }));
  };

  const toggleTag = (userId: string, tagKey: string) => {
    const current = getDraft(userId).tags;
    const next = current.includes(tagKey)
      ? current.filter((x) => x !== tagKey)
      : [...current, tagKey];
    updateDraft(userId, { tags: next });
  };

  const handleSubmit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      await apiClient.post(`/trips/${tripId}/ratings`, {
        ratings: peers.map((p) => {
          const d = getDraft(p.userId);
          return {
            rateeId: p.userId,
            score: d.score,
            tags: d.tags,
            ...(d.comment.trim() ? { comment: d.comment.trim() } : {}),
          };
        }),
      });
      navigation.goBack();
    } catch (err) {
      setError(getApiErrorMessage(err, t('common.errorGeneric')));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.title}>{t('rate.title')}</Text>
        <Text style={styles.subtitle}>{t('rate.subtitle')}</Text>

        {peers.length === 0 ? (
          <Text style={styles.muted}>{t('rate.noPeers')}</Text>
        ) : (
          peers.map((peer) => {
            const draft = getDraft(peer.userId);
            return (
              <View key={peer.id} style={styles.card}>
                <View style={styles.peerRow}>
                  <Avatar name={peer.user.fullName} uri={peer.user.avatarUrl} size={44} />
                  <Text style={styles.peerName}>{peer.user.fullName ?? 'RideMate'}</Text>
                </View>

                <RatingStars
                  value={draft.score}
                  onChange={(score) => updateDraft(peer.userId, { score })}
                />

                <Text style={styles.tagsLabel}>{t('rate.tagsLabel')}</Text>
                <View style={styles.tagsRow}>
                  {TAG_KEYS.map((key) => {
                    const selected = draft.tags.includes(key);
                    return (
                      <TouchableOpacity
                        key={key}
                        onPress={() => toggleTag(peer.userId, key)}
                        style={[styles.tagChip, selected && styles.tagChipActive]}
                      >
                        <Text style={[styles.tagText, selected && styles.tagTextActive]}>
                          {t(`rate.tags.${key}`)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <Input
                  placeholder={t('rate.commentPlaceholder')}
                  value={draft.comment}
                  onChangeText={(comment) => updateDraft(peer.userId, { comment })}
                />
              </View>
            );
          })
        )}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}

        {peers.length > 0 ? (
          <Button
            title={t('rate.submitRatings')}
            loading={submitting}
            onPress={() => void handleSubmit()}
          />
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
  container: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: colors.text,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  muted: {
    color: colors.textSecondary,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.sm,
  },
  peerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  peerName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  tagsLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  tagChip: {
    minHeight: touchTarget.minHeight - 6,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    backgroundColor: colors.background,
  },
  tagChipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  tagText: {
    fontSize: 13,
    color: colors.text,
  },
  tagTextActive: {
    color: colors.primaryDark,
    fontWeight: '600',
  },
  errorText: {
    color: colors.danger,
    textAlign: 'center',
  },
});
