import React from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radius, spacing } from '../theme';
import { SearchTripResult, TripDetail } from '../types/api';
import { formatDateTime, formatDistance, formatEtb } from '../utils/format';
import { Avatar } from './Avatar';

interface TripCardProps {
  trip: SearchTripResult | TripDetail;
  onPress: () => void;
}

export function TripCard({ trip, onPress }: TripCardProps) {
  const { t, i18n } = useTranslation();
  const seatsLeft = Math.max(0, trip.seatsTotal - trip.seatsTaken);
  const hasDistance = 'pickupDistanceM' in trip;

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={styles.card}
      accessibilityRole="button"
    >
      <View style={styles.headerRow}>
        <View style={styles.timePill}>
          <Text style={styles.timeText}>{formatDateTime(trip.departAt, i18n.language)}</Text>
        </View>
        <View style={styles.badges}>
          {trip.womenOnly ? (
            <View style={styles.womenBadge}>
              <Text style={styles.womenBadgeText}>{t('common.womenOnly')}</Text>
            </View>
          ) : null}
          <View style={styles.seatBadge}>
            <Text style={styles.seatBadgeText}>{t('common.seatsLeft', { count: seatsLeft })}</Text>
          </View>
        </View>
      </View>

      <View style={styles.routeBlock}>
        <View style={styles.routeRail}>
          <View style={[styles.dot, styles.pickupDot]} />
          <View style={styles.connectorLine} />
          <View style={[styles.dot, styles.destDot]} />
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
        <Text style={styles.distanceText}>
          {t('find.pickupDistance', { distance: formatDistance(trip.pickupDistanceM) })}
          {trip.destDistanceM > 0
            ? ` · ${t('find.destDistance', { distance: formatDistance(trip.destDistanceM) })}`
            : ''}
        </Text>
      ) : null}

      <View style={styles.divider} />

      <View style={styles.footerRow}>
        <View style={styles.creatorRow}>
          <Avatar name={trip.creator.fullName} uri={trip.creator.avatarUrl} size={36} />
          <View style={styles.creatorMeta}>
            <Text style={styles.creatorName} numberOfLines={1}>
              {trip.creator.fullName ?? 'RideMate'}
            </Text>
            <Text style={styles.creatorStats}>
              ★{' '}
              {trip.creator.ratingCount > 0
                ? trip.creator.ratingAvg.toFixed(1)
                : t('common.ratingNew')}{' '}
              · {t('common.tripsCompleted', { count: trip.creator.tripsCompleted })} ·{' '}
              {t('common.noShows', { count: trip.creator.noShowCount })}
            </Text>
          </View>
        </View>

        {trip.finalFareEtb || trip.estimatedFareEtb ? (
          <View style={styles.farePill}>
            <Text style={styles.fareText}>
              ~{formatEtb(trip.finalFareEtb ?? trip.estimatedFareEtb ?? 0)}
            </Text>
          </View>
        ) : null}
      </View>

      {trip.creator.isFlagged ? (
        <View style={styles.flagBanner}>
          <Text style={styles.flagText}>{t('common.flaggedWarning')}</Text>
        </View>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  timePill: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  timeText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  badges: {
    flexDirection: 'row',
    gap: spacing.xs,
  },
  womenBadge: {
    backgroundColor: colors.accentLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  womenBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.warning,
  },
  seatBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  seatBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  routeBlock: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginBottom: spacing.sm,
  },
  routeRail: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 5,
    marginRight: spacing.md,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  pickupDot: {
    backgroundColor: colors.primary,
  },
  connectorLine: {
    width: 2,
    flex: 1,
    minHeight: 14,
    backgroundColor: colors.border,
    marginVertical: 2,
  },
  destDot: {
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  routeLabels: {
    flex: 1,
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  placeText: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  distanceText: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: spacing.xs,
  },
  divider: {
    height: 1,
    backgroundColor: colors.surfaceMuted,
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
    gap: spacing.sm,
    flex: 1,
  },
  creatorMeta: {
    flex: 1,
  },
  creatorName: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  creatorStats: {
    fontSize: 12,
    color: colors.textSecondary,
  },
  farePill: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.md,
    marginLeft: spacing.sm,
  },
  fareText: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  flagBanner: {
    marginTop: spacing.sm,
    backgroundColor: colors.dangerLight,
    padding: spacing.sm,
    borderRadius: radius.sm,
  },
  flagText: {
    fontSize: 12,
    color: colors.danger,
    fontWeight: '500',
  },
});
