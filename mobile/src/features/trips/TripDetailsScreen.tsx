import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiErrorMessage } from '../../api/client';
import {
  useTripActionMutation,
  useTripDetailsQuery,
  useTripMatchesQuery,
} from '../../api/hooks';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { TripCard } from '../../components/TripCard';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { colors, radius, spacing, touchTarget } from '../../theme';
import { confirmAction } from '../../utils/dialog';
import { formatDateTime, formatEtb } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'TripDetails'>;

function formatShortDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }
  return date.toLocaleDateString(locale === 'am' ? 'am-ET' : 'en-US', {
    month: 'short',
    day: 'numeric',
  });
}

function formatShortTime(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '';
  }
  return date.toLocaleTimeString(locale === 'am' ? 'am-ET' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function TripDetailsScreen({ route, navigation }: Props) {
  const { tripId } = route.params;
  const { t, i18n } = useTranslation();
  const me = useAuthStore((s) => s.user);
  const tripQuery = useTripDetailsQuery(tripId);
  const actions = useTripActionMutation(tripId);
  const [actionError, setActionError] = useState<string | null>(null);

  const trip = tripQuery.data;
  const isCreator = Boolean(trip && me && trip.creatorId === me.id);
  const isJoined = Boolean(trip && trip.myMembershipStatus === 'joined');
  const isRequested = Boolean(trip && trip.myMembershipStatus === 'requested');

  const matchesQuery = useTripMatchesQuery(tripId, Boolean(trip && trip.status === 'open'));

  const runAction = async (fn: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await fn();
    } catch (err) {
      setActionError(getApiErrorMessage(err, t('common.errorGeneric')));
    }
  };

  const renderTopBar = (statusNode?: React.ReactNode) => (
    <View style={styles.topBar}>
      <View style={styles.topBarLeft}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
        >
          <Text style={styles.backIcon}>←</Text>
        </TouchableOpacity>
        <Text style={styles.topBarTitle}>{t('tripDetails.title')}</Text>
      </View>
      {statusNode}
    </View>
  );

  if (tripQuery.isError && !trip) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {renderTopBar()}
        <View style={[styles.center, styles.errorBox]}>
          <Text style={styles.errorText}>
            {getApiErrorMessage(tripQuery.error, t('common.errorGeneric'))}
          </Text>
          <Button
            title={t('common.retry')}
            variant="outline"
            onPress={() => void tripQuery.refetch()}
          />
        </View>
      </SafeAreaView>
    );
  }

  if (!trip) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        {renderTopBar()}
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const joinedMembers = trip.members.filter((m) => m.status === 'joined');
  const pendingMembers = trip.members.filter((m) => m.status === 'requested');
  const myMember = joinedMembers.find((m) => m.userId === me?.id);
  const vehicleParts = [trip.rideApp, trip.carModel, trip.plateNumber].filter(Boolean);
  const seatsLeft = Math.max(0, trip.seatsTotal - trip.seatsTaken);
  const seatDots = Array.from({ length: Math.max(1, trip.seatsTotal) });

  const handleShareTrip = async () => {
    const carInfo =
      vehicleParts.length > 0 ? ` (${vehicleParts.join(' · ')})` : '';
    const message = t('tripDetails.shareSummary', {
      pickup: trip.pickupLabel,
      dest: trip.destLabel,
      depart: formatDateTime(trip.departAt, i18n.language),
      carInfo,
    });
    try {
      await Share.share({ message });
    } catch {
      // Ignore user cancel
    }
  };

  const statusPill = (
    <View
      style={[
        styles.statusBadge,
        trip.status === 'cancelled' && styles.statusCancelled,
        trip.status === 'booked' && styles.statusBooked,
      ]}
    >
      <View
        style={[
          styles.statusDot,
          trip.status === 'cancelled' && styles.statusDotCancelled,
          trip.status === 'booked' && styles.statusDotBooked,
        ]}
      />
      <Text
        style={[
          styles.statusText,
          trip.status === 'cancelled' && styles.statusCancelledText,
          trip.status === 'booked' && styles.statusBookedText,
        ]}
      >
        {t(`tripDetails.status.${trip.status}`)}
      </Text>
    </View>
  );

  const canEditTrip = isCreator && (trip.status === 'open' || trip.status === 'full');
  const canRateTrip = isJoined && trip.status === 'completed';
  const canCancelTrip =
    isCreator &&
    (trip.status === 'open' || trip.status === 'full' || trip.status === 'booked');
  const canLeaveTrip =
    !isCreator &&
    (isJoined || isRequested) &&
    trip.status !== 'completed' &&
    trip.status !== 'cancelled';
  const hasActions =
    (!isCreator && !isJoined && !isRequested && trip.status === 'open') ||
    isRequested ||
    isJoined ||
    canEditTrip ||
    canRateTrip ||
    canCancelTrip ||
    canLeaveTrip;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      {renderTopBar(statusPill)}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={tripQuery.isRefetching}
            onRefresh={() => void tripQuery.refetch()}
          />
        }
      >
        {/* Departure Date/Time + Seat Dots Header */}
        <View style={styles.scheduleHeader}>
          <View>
            <Text style={styles.dateLabel}>{formatShortDate(trip.departAt, i18n.language)}</Text>
            <Text style={styles.timeTitle}>{formatShortTime(trip.departAt, i18n.language)}</Text>
          </View>

          <View style={styles.seatsRight}>
            <View style={styles.seatDotsRow}>
              {seatDots.map((_, idx) => (
                <View
                  key={idx}
                  style={[
                    styles.seatDot,
                    idx < trip.seatsTaken ? styles.seatDotFilled : styles.seatDotEmpty,
                  ]}
                />
              ))}
            </View>
            <Text style={styles.seatText}>
              {t('common.seatsCount', { taken: trip.seatsTaken, total: trip.seatsTotal })}
            </Text>
          </View>
        </View>

        {/* Route Card */}
        <View style={styles.card}>
          <View style={styles.routeBlock}>
            <View style={styles.routeRail}>
              <View style={[styles.dot, styles.dotPickup]} />
              <View style={styles.railLine} />
              <View style={[styles.dot, styles.dotDest]} />
            </View>
            <View style={styles.routeLabels}>
              <View style={styles.routeStop}>
                <Text style={styles.stopFieldLabel}>{t('tripDetails.pickupLabel')}</Text>
                <Text style={styles.placeTitle}>{trip.pickupLabel}</Text>
              </View>
              <View style={styles.routeStop}>
                <Text style={styles.stopFieldLabel}>{t('tripDetails.dropoffLabel')}</Text>
                <Text style={styles.placeTitle}>{trip.destLabel}</Text>
              </View>
            </View>
          </View>

          {trip.finalFareEtb || trip.estimatedFareEtb || myMember?.shareEtb ? (
            <View style={styles.fareStrip}>
              {trip.finalFareEtb ? (
                <Text style={styles.fareLine}>
                  {t('tripDetails.finalFare', { fare: formatEtb(trip.finalFareEtb) })}
                </Text>
              ) : trip.estimatedFareEtb ? (
                <Text style={styles.fareLine}>
                  {t('tripDetails.estimatedFare', { fare: formatEtb(trip.estimatedFareEtb) })}
                </Text>
              ) : null}

              {myMember?.shareEtb !== null && myMember?.shareEtb !== undefined ? (
                <Text style={styles.shareLine}>
                  {t('tripDetails.yourShare', { share: formatEtb(myMember.shareEtb) })}
                </Text>
              ) : null}
            </View>
          ) : null}

          {trip.notes ? <Text style={styles.notes}>{trip.notes}</Text> : null}

          {vehicleParts.length > 0 ? (
            <View style={styles.vehicleBox}>
              <Text style={styles.vehicleTitle}>🚕 {t('tripDetails.vehicleInfoTitle')}</Text>
              <Text style={styles.vehicleDetail}>{vehicleParts.join(' · ')}</Text>
            </View>
          ) : null}
        </View>

        {/* Riders Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardSectionTitle}>
              {t('tripDetails.membersTitle', { count: joinedMembers.length })}
            </Text>
            <Text style={styles.seatsOpenText}>
              {t('common.seatsLeft', { count: seatsLeft })}
            </Text>
          </View>

          {joinedMembers.map((member, index) => {
            const isBooker = trip.bookerId === member.userId;
            const isLast = index === joinedMembers.length - 1;
            return (
              <View key={member.id} style={[styles.memberRow, isLast && styles.memberRowLast]}>
                <TouchableOpacity
                  style={styles.memberLeft}
                  onPress={() =>
                    navigation.navigate('PublicProfile', { userId: member.userId })
                  }
                >
                  <Avatar name={member.user.fullName} uri={member.user.avatarUrl} size={44} />
                  <View style={styles.memberInfo}>
                    <View style={styles.memberTitleRow}>
                      <Text style={styles.memberName}>
                        {member.user.fullName ?? 'RideMate'}
                      </Text>
                      {member.role === 'creator' ? (
                        <View style={styles.roleBadge}>
                          <Text style={styles.roleBadgeText}>{t('tripDetails.creator')}</Text>
                        </View>
                      ) : null}
                      {isBooker ? (
                        <View style={styles.bookerBadge}>
                          <Text style={styles.bookerBadgeText}>{t('tripDetails.bookerBadge')}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.memberStats}>
                      ★ {member.user.ratingCount > 0 ? member.user.ratingAvg.toFixed(1) : t('common.ratingNew')} ·{' '}
                      {t('common.tripsCompleted', { count: member.user.tripsCompleted })} ·{' '}
                      {t('common.noShows', { count: member.user.noShowCount })}
                    </Text>
                    {trip.finalFareEtb ? (
                      <Text style={styles.memberFareMeta}>
                        {formatEtb(member.shareEtb ?? 0)} ·{' '}
                        {member.shareConfirmed ? t('tripDetails.confirmed') : t('tripDetails.notConfirmed')}
                        {trip.status === 'booked' || trip.status === 'completed'
                          ? ` · ${member.paymentStatus === 'paid'
                            ? t('tripDetails.paid')
                            : t('tripDetails.unpaid')
                          }`
                          : ''}
                      </Text>
                    ) : null}
                  </View>
                </TouchableOpacity>

                {isCreator &&
                member.userId !== me?.id &&
                trip.status !== 'completed' &&
                trip.status !== 'cancelled' ? (
                  <TouchableOpacity
                    style={styles.removeBtn}
                    onPress={() =>
                      void runAction(() => actions.removeMember.mutateAsync(member.userId))
                    }
                  >
                    <Text style={styles.removeText}>{t('tripDetails.removeMember')}</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            );
          })}
        </View>

        {isCreator && pendingMembers.length > 0 ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('tripDetails.pendingRequestsTitle')}</Text>
            {pendingMembers.map((req) => (
              <View key={req.id} style={styles.pendingCard}>
                <TouchableOpacity
                  style={styles.memberLeft}
                  onPress={() => navigation.navigate('PublicProfile', { userId: req.userId })}
                >
                  <Avatar name={req.user.fullName} uri={req.user.avatarUrl} size={40} />
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{req.user.fullName ?? 'RideMate'}</Text>
                    <Text style={styles.memberStats}>
                      ★ {req.user.ratingCount > 0 ? req.user.ratingAvg.toFixed(1) : t('common.ratingNew')} ·{' '}
                      {t('common.noShows', { count: req.user.noShowCount })}
                    </Text>
                  </View>
                </TouchableOpacity>
                <View style={styles.decisionRow}>
                  <Button
                    title={t('myTrips.reject')}
                    variant="outline"
                    onPress={() =>
                      void runAction(() => actions.rejectMember.mutateAsync(req.userId))
                    }
                    style={styles.decisionBtn}
                  />
                  <Button
                    title={t('myTrips.accept')}
                    onPress={() =>
                      void runAction(() => actions.acceptMember.mutateAsync(req.userId))
                    }
                    style={styles.decisionBtn}
                  />
                </View>
              </View>
            ))}
          </View>
        ) : null}

        {actionError ? <Text style={styles.errorText}>{actionError}</Text> : null}

        {(matchesQuery.data ?? []).length > 0 ? (
          <View style={styles.matchesSection}>
            <Text style={styles.sectionTitle}>{t('tripDetails.suggestedMatches')}</Text>
            {(matchesQuery.data ?? []).slice(0, 3).map((m) => (
              <TripCard
                key={m.id}
                trip={m}
                onPress={() => navigation.push('TripDetails', { tripId: m.id })}
              />
            ))}
          </View>
        ) : null}
      </ScrollView>

      {/* Pinned Bottom Action Footer */}
      {hasActions ? (
        <View style={styles.bottomActionsDock}>
          {!isCreator && !isJoined && !isRequested && trip.status === 'open' ? (
            <Button
              title={t('tripDetails.requestJoin')}
              loading={actions.requestJoin.isPending}
              onPress={() => void runAction(() => actions.requestJoin.mutateAsync())}
            />
          ) : null}

          {isRequested ? (
            <View style={styles.pendingBanner}>
              <Text style={styles.pendingBannerText}>{t('tripDetails.requestedBadge')}</Text>
            </View>
          ) : null}

          {isJoined ? (
            <View style={styles.primaryPair}>
              <TouchableOpacity
                style={styles.primaryActionBtn}
                onPress={() => navigation.navigate('TripChat', { tripId })}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.primaryActionText} numberOfLines={1}>
                  💬  {t('tripDetails.openChat')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryActionBtn}
                onPress={() => navigation.navigate('FareSplit', { tripId })}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryActionText} numberOfLines={1}>
                  💵  {t('tripDetails.fareSplit')}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {isJoined || canEditTrip || canRateTrip ? (
            <View style={styles.outlinePair}>
              {isJoined ? (
                <TouchableOpacity
                  style={styles.outlineActionBtn}
                  onPress={() => void handleShareTrip()}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Text style={styles.outlineActionText} numberOfLines={1}>
                    ↗  {t('tripDetails.shareTrip')}
                  </Text>
                </TouchableOpacity>
              ) : null}

              {canEditTrip ? (
                <TouchableOpacity
                  style={styles.outlineActionBtn}
                  onPress={() => navigation.navigate('EditTrip', { tripId })}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Text style={styles.outlineActionText} numberOfLines={1}>
                    ✎  {t('tripDetails.editTrip')}
                  </Text>
                </TouchableOpacity>
              ) : null}

              {canRateTrip ? (
                <TouchableOpacity
                  style={styles.outlineActionBtn}
                  onPress={() => navigation.navigate('RateTrip', { tripId })}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                >
                  <Text style={styles.outlineActionText} numberOfLines={1}>
                    ★  {t('tripDetails.rateTrip')}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {canCancelTrip ? (
            <TouchableOpacity
              style={styles.dangerSoftBtn}
              disabled={actions.cancelTrip.isPending}
              activeOpacity={0.8}
              accessibilityRole="button"
              onPress={() =>
                confirmAction({
                  title: t('tripDetails.cancelTrip'),
                  message: t('tripDetails.cancelConfirm'),
                  confirmText: t('tripDetails.cancelTrip'),
                  cancelText: t('common.cancel'),
                  destructive: true,
                  onConfirm: () => void runAction(() => actions.cancelTrip.mutateAsync()),
                })
              }
            >
              {actions.cancelTrip.isPending ? (
                <ActivityIndicator size="small" color={colors.danger} />
              ) : (
                <Text style={styles.dangerSoftText}>{t('tripDetails.cancelTrip')}</Text>
              )}
            </TouchableOpacity>
          ) : null}

          {canLeaveTrip ? (
            <TouchableOpacity
              style={styles.dangerSoftBtn}
              disabled={actions.leaveTrip.isPending}
              activeOpacity={0.8}
              accessibilityRole="button"
              onPress={() =>
                confirmAction({
                  title: t('tripDetails.leaveTrip'),
                  message: t('tripDetails.leaveConfirm'),
                  confirmText: t('tripDetails.leaveTrip'),
                  cancelText: t('common.cancel'),
                  destructive: true,
                  onConfirm: () =>
                    void runAction(async () => {
                      await actions.leaveTrip.mutateAsync();
                      if (navigation.canGoBack()) {
                        navigation.goBack();
                      }
                    }),
                })
              }
            >
              {actions.leaveTrip.isPending ? (
                <ActivityIndicator size="small" color={colors.danger} />
              ) : (
                <Text style={styles.dangerSoftText}>{t('tripDetails.leaveTrip')}</Text>
              )}
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
    backgroundColor: colors.background,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backIcon: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  topBarTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    padding: spacing.xl,
    gap: spacing.md,
  },
  scroll: {
    flex: 1,
  },
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  scheduleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingVertical: spacing.xs,
  },
  dateLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
    marginBottom: 2,
  },
  timeTitle: {
    fontSize: 26,
    fontWeight: '800',
    color: colors.text,
    letterSpacing: -0.3,
  },
  seatsRight: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  seatDotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  seatDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  seatDotFilled: {
    backgroundColor: colors.primaryDark,
  },
  seatDotEmpty: {
    backgroundColor: colors.border,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  statusBooked: {
    backgroundColor: colors.accentLight,
  },
  statusCancelled: {
    backgroundColor: colors.dangerLight,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.primaryDark,
  },
  statusDotBooked: {
    backgroundColor: colors.warning,
  },
  statusDotCancelled: {
    backgroundColor: colors.danger,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  statusBookedText: {
    color: colors.warning,
  },
  statusCancelledText: {
    color: colors.danger,
  },
  seatText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  routeBlock: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  routeRail: {
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    marginRight: spacing.md,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  dotPickup: {
    backgroundColor: colors.primaryDark,
  },
  railLine: {
    width: 1.5,
    flex: 1,
    minHeight: 24,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  dotDest: {
    backgroundColor: colors.accent,
  },
  routeLabels: {
    flex: 1,
    gap: spacing.md,
  },
  routeStop: {
    gap: 2,
  },
  stopFieldLabel: {
    fontSize: 12,
    fontWeight: '500',
    color: colors.textMuted,
  },
  placeTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  fareStrip: {
    marginTop: spacing.md,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.primaryLight,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  fareLine: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  shareLine: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  notes: {
    marginTop: spacing.sm,
    fontSize: 14,
    color: colors.textSecondary,
    backgroundColor: colors.background,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  vehicleBox: {
    marginTop: spacing.sm,
    backgroundColor: colors.accentLight,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  vehicleTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.warning,
    marginBottom: 2,
  },
  vehicleDetail: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cardSectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  seatsOpenText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.md,
  },
  memberRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  memberRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  memberLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    flex: 1,
  },
  memberInfo: {
    flex: 1,
  },
  memberTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  memberName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  roleBadge: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  bookerBadge: {
    backgroundColor: colors.accentLight,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  bookerBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.warning,
  },
  memberStats: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  memberFareMeta: {
    fontSize: 12,
    color: colors.primaryDark,
    fontWeight: '600',
    marginTop: 2,
  },
  removeBtn: {
    minHeight: touchTarget.minHeight,
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  removeText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  pendingCard: {
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
    gap: spacing.sm,
  },
  decisionRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  decisionBtn: {
    flex: 1,
  },
  bottomActionsDock: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
  primaryPair: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primaryActionBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  primaryActionText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    flex: 1,
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  secondaryActionText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },
  outlinePair: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  outlineActionBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  outlineActionText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  dangerSoftBtn: {
    minHeight: 44,
    borderRadius: radius.md,
    backgroundColor: colors.dangerLight,
    borderWidth: 1,
    borderColor: '#FECACA',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  dangerSoftText: {
    color: colors.danger,
    fontSize: 14,
    fontWeight: '700',
  },
  pendingBanner: {
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.accentLight,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pendingBannerText: {
    color: colors.warning,
    fontWeight: '700',
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    textAlign: 'center',
  },
  matchesSection: {
    marginTop: spacing.sm,
  },
});
