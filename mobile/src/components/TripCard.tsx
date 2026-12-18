import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { radius, shadows, spacing, ThemeColors, useTheme, useThemedStyles } from '../theme';
import { SearchTripResult, TripDetail } from '../types/api';
import { formatDateTime, formatDistance, formatEtb } from '../utils/format';
import { Avatar } from './Avatar';

interface TripCardProps {
  trip: SearchTripResult | TripDetail;
  onPress: () => void;
}

export function TripCard({ trip, onPress }: TripCardProps) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const seatsLeft = Math.max(0, trip.seatsTotal - trip.seatsTaken);
  const hasDistance = 'pickupDistanceM' in trip;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.86}
      style={styles.card}
      accessibilityRole="button"
    >
      <View style={styles.headerRow}>
        <View style={styles.timePill}>
          <Ionicons name="time-outline" size={14} color={colors.primaryDark} />
          <Text style={styles.timeText}>{formatDateTime(trip.departAt, i18n.language)}</Text>
        </View>
        <View style={styles.badges}>
          {trip.womenOnly ? (
            <View style={styles.womenBadge}>
              <Ionicons name="shield-checkmark" size={12} color={colors.accentDark} />
              <Text style={styles.womenBadgeText}>{t('common.womenOnly')}</Text>
            </View>
          ) : null}
          <View style={[styles.seatBadge, seatsLeft === 0 && styles.seatBadgeFull]}>
            <Ionicons
              name="people"
              size={12}
              color={seatsLeft === 0 ? colors.textSecondary : colors.primaryDark}
            />
            <Text style={[styles.seatBadgeText, seatsLeft === 0 && styles.seatBadgeFullText]}>
              {t('common.seatsLeft', { count: seatsLeft })}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.routeBlock}>
        <View style={styles.routeRail}>
          <View style={styles.pickupOuter}>
            <View style={styles.pickupInner} />
          </View>
          <View style={styles.connectorLine} />
          <Ionicons name="location" size={15} color={colors.accent} />
        </View>
        <View style={styles.routeLabels}>
          <Text style={styles.placeText} numberOfLines={1}>
            {trip.pickupLabel}
          </Text>
          <Text style={styles.placeText} numberOfLines={1}>
            {trip.destLabel}
          </Text>
        </View>
      </View>

      {hasDistance && (trip.pickupDistanceM > 0 || trip.destDistanceM > 0) ? (
        <View style={styles.distanceRow}>
          <Ionicons name="walk-outline" size={13} color={colors.textMuted} />
          <Text style={styles.distanceText} numberOfLines={1}>
            {t('find.pickupDistance', { distance: formatDistance(trip.pickupDistanceM) })}
            {trip.destDistanceM > 0
              ? ` · ${t('find.destDistance', { distance: formatDistance(trip.destDistanceM) })}`
              : ''}
          </Text>
        </View>
      ) : null}

      <View style={styles.divider} />

      <View style={styles.footerRow}>
        <View style={styles.creatorRow}>
          <Avatar name={trip.creator.fullName} uri={trip.creator.avatarUrl} size={38} />
          <View style={styles.creatorMeta}>
            <Text style={styles.creatorName} numberOfLines={1}>
              {trip.creator.fullName ?? 'RideMate'}
            </Text>
            <View style={styles.creatorStatsRow}>
              <Ionicons name="star" size={12} color={colors.accent} />
              <Text style={styles.creatorStats} numberOfLines={1}>
                {trip.creator.ratingCount > 0
                  ? trip.creator.ratingAvg.toFixed(1)
                  : t('common.ratingNew')}{' '}
                · {t('common.tripsCompleted', { count: trip.creator.tripsCompleted })}
                {trip.creator.noShowCount > 0
                  ? ` · ${t('common.noShows', { count: trip.creator.noShowCount })}`
                  : ''}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.fareGroup}>
          {trip.finalFareEtb || trip.estimatedFareEtb ? (
            <View style={styles.farePill}>
              <Text style={styles.fareText}>
                ~{formatEtb(trip.finalFareEtb ?? trip.estimatedFareEtb ?? 0)}
              </Text>
            </View>
          ) : null}
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </View>
      </View>

      {trip.creator.isFlagged ? (
        <View style={styles.flagBanner}>
          <Ionicons name="warning-outline" size={15} color={colors.danger} />
          <Text style={styles.flagText}>{t('common.flaggedWarning')}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    card: {
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      padding: spacing.lg,
      marginBottom: spacing.md,
      borderWidth: 1,
      borderColor: theme.border,
      ...shadows.sm,
    },
    headerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.md,
      gap: spacing.sm,
    },
    timePill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: theme.primarySoft,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 5,
      borderRadius: radius.full,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
    },
    timeText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.primaryDark,
    },
    badges: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      flexShrink: 1,
    },
    womenBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.accentLight,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 5,
      borderRadius: radius.full,
    },
    womenBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.accentDark,
    },
    seatBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.primaryLight,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 5,
      borderRadius: radius.full,
    },
    seatBadgeFull: {
      backgroundColor: theme.surfaceMuted,
    },
    seatBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.primaryDark,
    },
    seatBadgeFullText: {
      color: theme.textSecondary,
    },
    routeBlock: {
      flexDirection: 'row',
      alignItems: 'stretch',
      marginBottom: spacing.sm,
    },
    routeRail: {
      width: 18,
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 3,
      marginRight: spacing.md,
    },
    pickupOuter: {
      width: 14,
      height: 14,
      borderRadius: 7,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pickupInner: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: theme.primary,
    },
    connectorLine: {
      width: 2,
      flex: 1,
      minHeight: 14,
      backgroundColor: theme.borderStrong,
      marginVertical: 2,
      borderRadius: 1,
    },
    routeLabels: {
      flex: 1,
      justifyContent: 'space-between',
      gap: spacing.sm + 2,
    },
    placeText: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.text,
    },
    distanceRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      marginBottom: spacing.xs,
    },
    distanceText: {
      fontSize: 12,
      fontWeight: '500',
      color: theme.textMuted,
      flex: 1,
    },
    divider: {
      height: 1,
      backgroundColor: theme.surfaceMuted,
      marginVertical: spacing.sm,
    },
    footerRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    creatorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm + 2,
      flex: 1,
    },
    creatorMeta: {
      flex: 1,
    },
    creatorName: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.text,
    },
    creatorStatsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 2,
    },
    creatorStats: {
      fontSize: 12,
      color: theme.textSecondary,
      flex: 1,
    },
    fareGroup: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginLeft: spacing.sm,
    },
    farePill: {
      backgroundColor: theme.isDark ? theme.primaryLight : theme.primaryDark,
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      borderRadius: radius.full,
    },
    fareText: {
      fontSize: 13,
      fontWeight: '800',
      color: theme.isDark ? theme.primaryDark : theme.white,
    },
    flagBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: spacing.sm,
      backgroundColor: theme.dangerLight,
      padding: spacing.sm,
      borderRadius: radius.sm,
    },
    flagText: {
      fontSize: 12,
      color: theme.danger,
      fontWeight: '600',
      flex: 1,
    },
  });
