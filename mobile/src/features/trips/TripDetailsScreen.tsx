import { Ionicons } from '@expo/vector-icons';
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
import {
  radius,
  shadows,
  spacing,
  ThemeColors,
  touchTarget,
  useTheme,
  useThemedStyles,
} from '../../theme';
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
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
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
          <Ionicons name="arrow-back" size={19} color={colors.text} />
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
            icon="refresh"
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
        {/* Departure Date/Time + Seat Dots Hero Card */}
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
              <View style={styles.pickupOuter}>
                <View style={styles.pickupInner} />
              </View>
              <View style={styles.railLine} />
              <Ionicons name="location" size={16} color={colors.accent} />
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
              <View style={styles.vehicleHeaderRow}>
                <Ionicons name="car-sport" size={15} color={colors.accentDark} />
                <Text style={styles.vehicleTitle}>{t('tripDetails.vehicleInfoTitle')}</Text>
              </View>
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
            <View style={styles.seatsOpenPill}>
              <Text style={styles.seatsOpenText}>
                {t('common.seatsLeft', { count: seatsLeft })}
              </Text>
            </View>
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
                    <View style={styles.memberStatsRow}>
                      <Ionicons name="star" size={12} color={colors.accent} />
                      <Text style={styles.memberStats}>
                        {member.user.ratingCount > 0 ? member.user.ratingAvg.toFixed(1) : t('common.ratingNew')} ·{' '}
                        {t('common.tripsCompleted', { count: member.user.tripsCompleted })} ·{' '}
                        {t('common.noShows', { count: member.user.noShowCount })}
                      </Text>
                    </View>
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
                  <Avatar name={req.user.fullName} uri={req.user.avatarUrl} size={42} />
                  <View style={styles.memberInfo}>
                    <Text style={styles.memberName}>{req.user.fullName ?? 'RideMate'}</Text>
                    <View style={styles.memberStatsRow}>
                      <Ionicons name="star" size={12} color={colors.accent} />
                      <Text style={styles.memberStats}>
                        {req.user.ratingCount > 0 ? req.user.ratingAvg.toFixed(1) : t('common.ratingNew')} ·{' '}
                        {t('common.noShows', { count: req.user.noShowCount })}
                      </Text>
                    </View>
                  </View>
                </TouchableOpacity>
                <View style={styles.decisionRow}>
                  <Button
                    title={t('myTrips.reject')}
                    variant="outline"
                    icon="close-outline"
                    onPress={() =>
                      void runAction(() => actions.rejectMember.mutateAsync(req.userId))
                    }
                    style={styles.decisionBtn}
                  />
                  <Button
                    title={t('myTrips.accept')}
                    icon="checkmark"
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
              icon="enter-outline"
              loading={actions.requestJoin.isPending}
              onPress={() => void runAction(() => actions.requestJoin.mutateAsync())}
            />
          ) : null}

          {isRequested ? (
            <View style={styles.pendingBanner}>
              <Ionicons name="hourglass-outline" size={16} color={colors.warning} />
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
                <Ionicons name="chatbubbles" size={16} color={colors.white} />
                <Text style={styles.primaryActionText} numberOfLines={1}>
                  {t('tripDetails.openChat')}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.secondaryActionBtn}
                onPress={() => navigation.navigate('FareSplit', { tripId })}
                activeOpacity={0.85}
                accessibilityRole="button"
              >
                <Ionicons name="wallet-outline" size={16} color={colors.primaryDark} />
                <Text style={styles.secondaryActionText} numberOfLines={1}>
                  {t('tripDetails.fareSplit')}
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
                  <Ionicons name="share-social-outline" size={15} color={colors.text} />
                  <Text style={styles.outlineActionText} numberOfLines={1}>
                    {t('tripDetails.shareTrip')}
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
                  <Ionicons name="create-outline" size={15} color={colors.text} />
                  <Text style={styles.outlineActionText} numberOfLines={1}>
                    {t('tripDetails.editTrip')}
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
                  <Ionicons name="star-outline" size={15} color={colors.accentDark} />
                  <Text style={styles.outlineActionText} numberOfLines={1}>
                    {t('tripDetails.rateTrip')}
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

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.background,
    },
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.sm + 2,
      backgroundColor: theme.background,
    },
    topBarLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      justifyContent: 'center',
      ...shadows.sm,
    },
    topBarTitle: {
      fontSize: 19,
      fontWeight: '800',
      color: theme.text,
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
      backgroundColor: theme.heroBg,
      borderRadius: radius.xl,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      ...shadows.md,
    },
    dateLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: '#D1FAE5',
      marginBottom: 2,
    },
    timeTitle: {
      fontSize: 28,
      fontWeight: '800',
      color: theme.white,
      letterSpacing: -0.4,
    },
    seatsRight: {
      alignItems: 'flex-end',
      gap: spacing.xs,
    },
    seatDotsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
    },
    seatDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    seatDotFilled: {
      backgroundColor: theme.accent,
    },
    seatDotEmpty: {
      backgroundColor: 'rgba(255,255,255,0.28)',
    },
    seatText: {
      fontSize: 12,
      fontWeight: '700',
      color: '#D1FAE5',
    },
    card: {
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: theme.border,
      ...shadows.sm,
    },
    statusBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: theme.primaryLight,
      paddingHorizontal: spacing.md,
      paddingVertical: 6,
      borderRadius: radius.full,
    },
    statusBooked: {
      backgroundColor: theme.accentLight,
    },
    statusCancelled: {
      backgroundColor: theme.dangerLight,
    },
    statusDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: theme.primaryDark,
    },
    statusDotBooked: {
      backgroundColor: theme.warning,
    },
    statusDotCancelled: {
      backgroundColor: theme.danger,
    },
    statusText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.primaryDark,
    },
    statusBookedText: {
      color: theme.warning,
    },
    statusCancelledText: {
      color: theme.danger,
    },
    routeBlock: {
      flexDirection: 'row',
      alignItems: 'stretch',
    },
    routeRail: {
      width: 18,
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 10,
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
    railLine: {
      width: 2,
      flex: 1,
      minHeight: 24,
      backgroundColor: theme.borderStrong,
      marginVertical: 4,
    },
    routeLabels: {
      flex: 1,
      gap: spacing.md,
    },
    routeStop: {
      gap: 2,
    },
    stopFieldLabel: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.textMuted,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    placeTitle: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.text,
    },
    fareStrip: {
      marginTop: spacing.md,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      backgroundColor: theme.primaryLight,
      padding: spacing.md,
      borderRadius: radius.md,
    },
    fareLine: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.primaryDark,
    },
    shareLine: {
      fontSize: 14,
      fontWeight: '800',
      color: theme.primaryDark,
    },
    notes: {
      marginTop: spacing.sm,
      fontSize: 14,
      color: theme.textSecondary,
      backgroundColor: theme.background,
      padding: spacing.md,
      borderRadius: radius.md,
    },
    vehicleBox: {
      marginTop: spacing.sm,
      backgroundColor: theme.accentLight,
      padding: spacing.md,
      borderRadius: radius.md,
    },
    vehicleHeaderRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: 2,
    },
    vehicleTitle: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.accentDark,
    },
    vehicleDetail: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.text,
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
      color: theme.text,
    },
    seatsOpenPill: {
      backgroundColor: theme.primaryLight,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 3,
      borderRadius: radius.full,
    },
    seatsOpenText: {
      fontSize: 11,
      fontWeight: '800',
      color: theme.primaryDark,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.text,
      marginBottom: spacing.md,
    },
    memberRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: spacing.sm + 2,
      borderBottomWidth: 1,
      borderBottomColor: theme.surfaceMuted,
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
      color: theme.text,
    },
    roleBadge: {
      backgroundColor: theme.surfaceMuted,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    roleBadgeText: {
      fontSize: 11,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    bookerBadge: {
      backgroundColor: theme.accentLight,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    bookerBadgeText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.accentDark,
    },
    memberStatsRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      marginTop: 2,
    },
    memberStats: {
      fontSize: 12,
      color: theme.textSecondary,
      flex: 1,
    },
    memberFareMeta: {
      fontSize: 12,
      color: theme.primaryDark,
      fontWeight: '600',
      marginTop: 2,
    },
    removeBtn: {
      minHeight: touchTarget.minHeight,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    removeText: {
      color: theme.danger,
      fontSize: 13,
      fontWeight: '700',
    },
    pendingCard: {
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: theme.surfaceMuted,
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
      paddingTop: spacing.sm + 2,
      paddingBottom: spacing.md,
      backgroundColor: theme.surface,
      borderTopWidth: 1,
      borderTopColor: theme.border,
      gap: spacing.sm,
      ...shadows.md,
    },
    primaryPair: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    primaryActionBtn: {
      flex: 1,
      minHeight: 48,
      borderRadius: radius.md,
      backgroundColor: theme.primary,
      flexDirection: 'row',
      gap: 6,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      ...shadows.primary,
    },
    primaryActionText: {
      color: theme.white,
      fontSize: 13,
      fontWeight: '800',
    },
    secondaryActionBtn: {
      flex: 1,
      minHeight: 48,
      borderRadius: radius.md,
      backgroundColor: theme.primaryLight,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      flexDirection: 'row',
      gap: 6,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    secondaryActionText: {
      color: theme.primaryDark,
      fontSize: 13,
      fontWeight: '800',
    },
    outlinePair: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    outlineActionBtn: {
      flex: 1,
      minHeight: 42,
      borderRadius: radius.md,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      flexDirection: 'row',
      gap: 5,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    outlineActionText: {
      color: theme.text,
      fontSize: 12,
      fontWeight: '700',
    },
    dangerSoftBtn: {
      minHeight: 44,
      borderRadius: radius.md,
      backgroundColor: theme.dangerLight,
      borderWidth: 1,
      borderColor: theme.danger,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    dangerSoftText: {
      color: theme.danger,
      fontSize: 14,
      fontWeight: '700',
    },
    pendingBanner: {
      flexDirection: 'row',
      gap: 6,
      minHeight: touchTarget.minHeight,
      backgroundColor: theme.accentLight,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pendingBannerText: {
      color: theme.warning,
      fontWeight: '700',
    },
    errorText: {
      color: theme.danger,
      fontSize: 14,
      textAlign: 'center',
    },
    matchesSection: {
      marginTop: spacing.sm,
    },
  });
