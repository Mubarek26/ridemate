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

  if (tripQuery.isError && !trip) {
    return (
      <SafeAreaView style={styles.safe}>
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
      <SafeAreaView style={styles.safe}>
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

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={tripQuery.isRefetching}
            onRefresh={() => void tripQuery.refetch()}
          />
        }
      >
        <View style={styles.heroCard}>
          <View style={styles.badgeRow}>
            <View
              style={[
                styles.statusBadge,
                trip.status === 'cancelled' && styles.statusCancelled,
                trip.status === 'booked' && styles.statusBooked,
              ]}
            >
              <Text
                style={[
                  styles.statusText,
                  trip.status === 'cancelled' && styles.statusCancelledText,
                ]}
              >
                {t(`tripDetails.status.${trip.status}`)}
              </Text>
            </View>
            <Text style={styles.seatText}>
              {t('common.seatsCount', { taken: trip.seatsTaken, total: trip.seatsTotal })}
            </Text>
          </View>

          <Text style={styles.timeText}>{formatDateTime(trip.departAt, i18n.language)}</Text>

          <View style={styles.routeBlock}>
            <View style={styles.routeRail}>
              <View style={[styles.dot, styles.dotPickup]} />
              <View style={styles.railLine} />
              <View style={[styles.dot, styles.dotDest]} />
            </View>
            <View style={styles.routeLabels}>
              <Text style={styles.placeTitle}>{trip.pickupLabel}</Text>
              <Text style={styles.placeTitle}>{trip.destLabel}</Text>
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

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {t('tripDetails.membersTitle', { count: joinedMembers.length })}
          </Text>

          {joinedMembers.map((member) => {
            const isBooker = trip.bookerId === member.userId;
            return (
              <View key={member.id} style={styles.memberRow}>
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
                          ? ` · ${
                              member.paymentStatus === 'paid'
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

        <View style={styles.actionsCol}>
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
            <>
              <View style={styles.primaryPair}>
                <Button
                  title={t('tripDetails.openChat')}
                  onPress={() => navigation.navigate('TripChat', { tripId })}
                  style={styles.decisionBtn}
                />
                <Button
                  title={t('tripDetails.fareSplit')}
                  variant="secondary"
                  onPress={() => navigation.navigate('FareSplit', { tripId })}
                  style={styles.decisionBtn}
                />
              </View>
              <Button
                title={`↗ ${t('tripDetails.shareTrip')}`}
                variant="outline"
                onPress={() => void handleShareTrip()}
              />
            </>
          ) : null}

          {isCreator && (trip.status === 'open' || trip.status === 'full') ? (
            <Button
              title={t('tripDetails.editTrip')}
              variant="outline"
              onPress={() => navigation.navigate('EditTrip', { tripId })}
            />
          ) : null}

          {isJoined && trip.status === 'completed' ? (
            <Button
              title={t('tripDetails.rateTrip')}
              variant="outline"
              onPress={() => navigation.navigate('RateTrip', { tripId })}
            />
          ) : null}

          {isCreator &&
          (trip.status === 'open' || trip.status === 'full' || trip.status === 'booked') ? (
            <Button
              title={t('tripDetails.cancelTrip')}
              variant="danger"
              loading={actions.cancelTrip.isPending}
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
            />
          ) : null}

          {!isCreator &&
          (isJoined || isRequested) &&
          trip.status !== 'completed' &&
          trip.status !== 'cancelled' ? (
            <Button
              title={t('tripDetails.leaveTrip')}
              variant="outline"
              loading={actions.leaveTrip.isPending}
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
            />
          ) : null}
        </View>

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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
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
  container: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  heroCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  badgeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  statusBadge: {
    backgroundColor: colors.primaryLight,
    paddingHorizontal: spacing.md,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  statusBooked: {
    backgroundColor: colors.accentLight,
  },
  statusCancelled: {
    backgroundColor: colors.dangerLight,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primaryDark,
  },
  statusCancelledText: {
    color: colors.danger,
  },
  seatText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  timeText: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.md,
  },
  routeBlock: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginBottom: spacing.md,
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
  dotPickup: {
    backgroundColor: colors.primary,
  },
  railLine: {
    width: 2,
    flex: 1,
    minHeight: 16,
    backgroundColor: colors.border,
    marginVertical: 3,
  },
  dotDest: {
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  routeLabels: {
    flex: 1,
    gap: spacing.sm,
  },
  placeTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  fareStrip: {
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
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  bookerBadge: {
    backgroundColor: colors.accentLight,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: radius.sm,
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
  primaryPair: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  decisionBtn: {
    flex: 1,
  },
  actionsCol: {
    gap: spacing.sm,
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
    marginTop: spacing.md,
  },
});
