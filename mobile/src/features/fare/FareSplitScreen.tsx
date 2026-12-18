import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiErrorMessage } from '../../api/client';
import { useTripActionMutation, useTripDetailsQuery } from '../../api/hooks';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { radius, shadows, spacing, ThemeColors, useTheme, useThemedStyles } from '../../theme';
import { calculateLocalSharePreview, formatEtb } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'FareSplit'>;

export function FareSplitScreen({ route, navigation }: Props) {
  const { tripId } = route.params;
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const me = useAuthStore((s) => s.user);
  const tripQuery = useTripDetailsQuery(tripId);
  const actions = useTripActionMutation(tripId);

  const trip = tripQuery.data;
  const [fareInput, setFareInput] = useState('');
  const [rideApp, setRideApp] = useState('Feres');
  const [carModel, setCarModel] = useState('');
  const [plateNumber, setPlateNumber] = useState('');
  const [vehicleHydrated, setVehicleHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (trip?.finalFareEtb && !fareInput) {
      setFareInput(String(trip.finalFareEtb));
    }
    if (trip && !vehicleHydrated) {
      if (trip.rideApp) setRideApp(trip.rideApp);
      if (trip.carModel) setCarModel(trip.carModel);
      if (trip.plateNumber) setPlateNumber(trip.plateNumber);
      setVehicleHydrated(true);
    }
  }, [trip, fareInput, vehicleHydrated]);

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
  const bookerMember = joinedMembers.find((m) => m.userId === trip.bookerId);
  const isBooker = Boolean(me && trip.bookerId === me.id);
  const isCreator = Boolean(me && trip.creatorId === me.id);
  const myMember = joinedMembers.find((m) => m.userId === me?.id);
  const allConfirmed = joinedMembers.length >= 2 && joinedMembers.every((m) => m.shareConfirmed);

  const activeStep =
    trip.status === 'booked' || trip.status === 'completed'
      ? 4
      : allConfirmed
        ? 3
        : trip.finalFareEtb
          ? 2
          : trip.bookerId
            ? 2
            : 1;

  const parsedFare = parseInt(fareInput.trim(), 10);
  const preview =
    !Number.isNaN(parsedFare) && parsedFare > 0
      ? calculateLocalSharePreview(parsedFare, joinedMembers.length)
      : null;

  const runAction = async (fn: () => Promise<unknown>) => {
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(getApiErrorMessage(err, t('common.errorGeneric')));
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
        <View style={styles.stepperRow}>
          {[
            { num: 1, label: t('fare.stepBooker') },
            { num: 2, label: t('fare.stepFare') },
            { num: 3, label: t('fare.stepConfirm') },
            { num: 4, label: t('fare.stepBooked') },
          ].map((s) => {
            const done = activeStep >= s.num;
            return (
              <View key={s.num} style={[styles.stepPill, done && styles.stepPillDone]}>
                <Text style={[styles.stepText, done && styles.stepTextDone]} numberOfLines={1}>
                  {s.num}. {s.label}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.card}>
          {trip.bookerId ? (
            <View style={styles.bookerRow}>
              <View style={styles.bookerIconCircle}>
                <Ionicons name="checkmark-circle" size={18} color={colors.primary} />
              </View>
              <Text style={styles.bookerText}>
                {t('fare.bookerAssigned', {
                  name: bookerMember?.user.fullName ?? 'RideMate',
                })}
              </Text>
            </View>
          ) : (
            <View style={styles.colGap}>
              <Text style={styles.muted}>{t('fare.noBookerYet')}</Text>
              {(trip.status === 'open' || trip.status === 'full') && myMember ? (
                <Button
                  title={t('fare.claimBooker')}
                  icon="hand-left-outline"
                  loading={actions.claimBooker.isPending}
                  onPress={() => void runAction(() => actions.claimBooker.mutateAsync())}
                />
              ) : null}
            </View>
          )}
        </View>

        {isBooker && (trip.status === 'open' || trip.status === 'full') ? (
          <View style={styles.card}>
            <Input
              label={t('fare.enterFareLabel')}
              placeholder={t('fare.enterFarePlaceholder')}
              keyboardType="number-pad"
              value={fareInput}
              onChangeText={setFareInput}
            />
            {preview ? (
              <View style={styles.previewBox}>
                <Text style={styles.previewHeading}>{t('fare.previewTitle')}</Text>
                <View style={styles.previewCols}>
                  <View style={styles.previewMetric}>
                    <Text style={styles.previewVal}>{formatEtb(preview.perRider)}</Text>
                    <Text style={styles.previewLbl}>{t('fare.perRiderPreview')}</Text>
                  </View>
                  <View style={styles.previewMetric}>
                    <Text style={styles.previewVal}>{formatEtb(preview.bookerShare)}</Text>
                    <Text style={styles.previewLbl}>{t('fare.bookerPreview')}</Text>
                  </View>
                </View>
              </View>
            ) : null}
            <Button
              title={t('fare.updateFare')}
              icon="calculator-outline"
              loading={actions.setFare.isPending}
              disabled={!preview}
              onPress={() => void runAction(() => actions.setFare.mutateAsync(parsedFare))}
            />
          </View>
        ) : null}

        {trip.finalFareEtb ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('fare.breakdownTitle')}</Text>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('fare.totalFare')}</Text>
              <Text style={styles.summaryValue}>{formatEtb(trip.finalFareEtb)}</Text>
            </View>
            <View style={styles.summaryRow}>
              <Text style={styles.summaryLabel}>{t('fare.riderCount')}</Text>
              <Text style={styles.summaryValue}>{joinedMembers.length}</Text>
            </View>
            <Text style={styles.ruleHint}>{t('fare.perRiderRule')}</Text>

            {joinedMembers.map((member) => (
              <View key={member.id} style={styles.shareRow}>
                <View style={styles.shareLeft}>
                  <Text style={styles.memberName}>
                    {member.user.fullName ?? 'Rider'}
                    {member.userId === trip.bookerId ? ` (${t('tripDetails.bookerBadge')})` : ''}
                  </Text>
                  <Text
                    style={[
                      styles.confirmMeta,
                      member.shareConfirmed ? styles.metaConfirmed : undefined,
                    ]}
                  >
                    {member.shareConfirmed
                      ? `✓ ${t('tripDetails.confirmed')}`
                      : t('tripDetails.notConfirmed')}
                  </Text>
                </View>
                <Text style={styles.shareAmount}>{formatEtb(member.shareEtb ?? 0)}</Text>
              </View>
            ))}

            {(trip.status === 'open' || trip.status === 'full') && myMember ? (
              myMember.shareConfirmed ? (
                <View style={styles.confirmedBanner}>
                  <Ionicons name="checkmark-circle" size={18} color={colors.success} />
                  <Text style={styles.confirmedText}>{t('fare.shareConfirmedBadge')}</Text>
                </View>
              ) : (
                <Button
                  title={t('fare.confirmShare')}
                  icon="checkmark-circle-outline"
                  loading={actions.confirmShare.isPending}
                  onPress={() => void runAction(() => actions.confirmShare.mutateAsync())}
                  style={styles.topMargin}
                />
              )
            ) : null}
          </View>
        ) : null}

        {isBooker && (trip.status === 'open' || trip.status === 'full') && trip.finalFareEtb ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('fare.vehicleDetailsTitle')}</Text>
            <Text style={styles.fieldLabel}>{t('fare.rideAppLabel')}</Text>
            <View style={styles.appChipsRow}>
              {['Ride', 'Feres', 'ZayRide', 'Other'].map((appName) => {
                const active = rideApp === appName;
                return (
                  <TouchableOpacity
                    key={appName}
                    onPress={() => setRideApp(appName)}
                    style={[styles.appChip, active && styles.appChipActive]}
                  >
                    <Text style={[styles.appChipText, active && styles.appChipTextActive]}>
                      {appName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Input
              label={t('fare.carModelLabel')}
              value={carModel}
              onChangeText={setCarModel}
            />
            <Input
              label={t('fare.plateNumberLabel')}
              value={plateNumber}
              onChangeText={setPlateNumber}
            />
            <Text style={styles.ruleHint}>{t('fare.markBookedHint')}</Text>
            <Button
              title={t('fare.markBooked')}
              icon="car-sport"
              disabled={!allConfirmed}
              loading={actions.markBooked.isPending}
              onPress={() =>
                void runAction(() =>
                  actions.markBooked.mutateAsync({
                    rideApp,
                    ...(carModel.trim() ? { carModel: carModel.trim() } : {}),
                    ...(plateNumber.trim() ? { plateNumber: plateNumber.trim() } : {}),
                  }),
                )
              }
            />
          </View>
        ) : null}

        {(isBooker || isCreator) && trip.status === 'booked' ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('fare.vehicleDetailsTitle')}</Text>
            <View style={styles.appChipsRow}>
              {['Ride', 'Feres', 'ZayRide', 'Other'].map((appName) => {
                const active = rideApp === appName;
                return (
                  <TouchableOpacity
                    key={appName}
                    onPress={() => setRideApp(appName)}
                    style={[styles.appChip, active && styles.appChipActive]}
                  >
                    <Text style={[styles.appChipText, active && styles.appChipTextActive]}>
                      {appName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Input
              label={t('fare.carModelLabel')}
              value={carModel}
              onChangeText={setCarModel}
            />
            <Input
              label={t('fare.plateNumberLabel')}
              value={plateNumber}
              onChangeText={setPlateNumber}
            />
            <Button
              title={t('fare.saveVehicleDetails')}
              variant="outline"
              loading={actions.updateRideDetails.isPending}
              onPress={() =>
                void runAction(() =>
                  actions.updateRideDetails.mutateAsync({
                    rideApp,
                    carModel: carModel.trim(),
                    plateNumber: plateNumber.trim(),
                  }),
                )
              }
            />
          </View>
        ) : null}

        {(trip.status === 'booked' || trip.status === 'completed') && trip.finalFareEtb ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('fare.paymentChecklist')}</Text>
            {joinedMembers.map((member) => {
              const methodLabel =
                member.paymentMethod === 'mobile_money'
                  ? ` (${t('fare.methodMobile')})`
                  : member.paymentMethod === 'cash'
                    ? ` (${t('fare.methodCash')})`
                    : '';
              return (
                <View key={member.id} style={styles.payRow}>
                  <View style={styles.shareLeft}>
                    <Text style={styles.memberName}>{member.user.fullName ?? 'Rider'}</Text>
                    <Text style={styles.confirmMeta}>
                      {formatEtb(member.shareEtb ?? 0)} ·{' '}
                      {member.paymentStatus === 'paid'
                        ? `✓ ${t('tripDetails.paid')}${methodLabel}`
                        : t('tripDetails.unpaid')}
                    </Text>
                  </View>

                  {isBooker &&
                  member.userId !== me?.id &&
                  member.paymentStatus !== 'paid' ? (
                    <View style={styles.payActions}>
                      <Button
                        title={t('fare.markPaidCash')}
                        onPress={() =>
                          void runAction(() =>
                            actions.markPaid.mutateAsync({
                              userId: member.userId,
                              paymentMethod: 'cash',
                            }),
                          )
                        }
                        style={styles.smallBtn}
                      />
                      <Button
                        title={t('fare.markPaidMobile')}
                        variant="secondary"
                        onPress={() =>
                          void runAction(() =>
                            actions.markPaid.mutateAsync({
                              userId: member.userId,
                              paymentMethod: 'mobile_money',
                            }),
                          )
                        }
                        style={styles.smallBtn}
                      />
                      <Button
                        title={t('fare.markNoShow')}
                        variant="outline"
                        onPress={() =>
                          void runAction(() => actions.markNoShow.mutateAsync(member.userId))
                        }
                        style={styles.smallBtn}
                      />
                    </View>
                  ) : null}
                </View>
              );
            })}

            {(isBooker || isCreator) && trip.status === 'booked' ? (
              <Button
                title={t('fare.markCompleted')}
                icon="checkmark-done"
                loading={actions.completeTrip.isPending}
                onPress={() =>
                  void runAction(async () => {
                    await actions.completeTrip.mutateAsync();
                    navigation.replace('RateTrip', { tripId });
                  })
                }
                style={styles.topMargin}
              />
            ) : null}
          </View>
        ) : null}

        {error ? <Text style={styles.errorText}>{error}</Text> : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.background,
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
    stepperRow: {
      flexDirection: 'row',
      gap: spacing.xs,
    },
    stepPill: {
      flex: 1,
      minHeight: 38,
      borderRadius: radius.full,
      backgroundColor: theme.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
    },
    stepPillDone: {
      backgroundColor: theme.primary,
      ...shadows.sm,
    },
    stepText: {
      fontSize: 11,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    stepTextDone: {
      color: theme.white,
      fontWeight: '800',
    },
    card: {
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      padding: spacing.lg,
      borderWidth: 1,
      borderColor: theme.border,
      ...shadows.sm,
    },
    colGap: {
      gap: spacing.sm,
    },
    bookerRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    bookerIconCircle: {
      width: 30,
      height: 30,
      borderRadius: 15,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bookerText: {
      flex: 1,
      fontSize: 15,
      fontWeight: '700',
      color: theme.primaryDark,
    },
    muted: {
      fontSize: 14,
      color: theme.textSecondary,
    },
    previewBox: {
      backgroundColor: theme.primaryLight,
      borderRadius: radius.md,
      padding: spacing.md,
      marginBottom: spacing.md,
    },
    previewHeading: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.primaryDark,
      marginBottom: spacing.xs,
    },
    previewCols: {
      flexDirection: 'row',
      gap: spacing.md,
    },
    previewMetric: {
      flex: 1,
    },
    previewVal: {
      fontSize: 18,
      fontWeight: '800',
      color: theme.primaryDark,
    },
    previewLbl: {
      fontSize: 12,
      color: theme.textSecondary,
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.text,
      marginBottom: spacing.md,
    },
    summaryRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: spacing.xs,
    },
    summaryLabel: {
      fontSize: 14,
      color: theme.textSecondary,
    },
    summaryValue: {
      fontSize: 15,
      fontWeight: '700',
      color: theme.text,
    },
    ruleHint: {
      fontSize: 12,
      color: theme.textMuted,
      marginVertical: spacing.sm,
    },
    shareRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: theme.surfaceMuted,
    },
    shareLeft: {
      flex: 1,
    },
    memberName: {
      fontSize: 14,
      fontWeight: '700',
      color: theme.text,
    },
    confirmMeta: {
      fontSize: 12,
      color: theme.textSecondary,
    },
    metaConfirmed: {
      color: theme.success,
      fontWeight: '700',
    },
    shareAmount: {
      fontSize: 15,
      fontWeight: '800',
      color: theme.primaryDark,
    },
    confirmedBanner: {
      flexDirection: 'row',
      gap: 6,
      marginTop: spacing.md,
      backgroundColor: theme.successLight,
      padding: spacing.md,
      borderRadius: radius.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    confirmedText: {
      color: theme.success,
      fontWeight: '700',
    },
    topMargin: {
      marginTop: spacing.md,
    },
    payRow: {
      paddingVertical: spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: theme.surfaceMuted,
      gap: spacing.sm,
    },
    payActions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
    },
    smallBtn: {
      flexGrow: 1,
    },
    fieldLabel: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.textSecondary,
      marginBottom: spacing.xs,
    },
    appChipsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginBottom: spacing.md,
    },
    appChip: {
      minHeight: 38,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.background,
      justifyContent: 'center',
    },
    appChipActive: {
      backgroundColor: theme.primaryLight,
      borderColor: theme.primary,
    },
    appChipText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.text,
    },
    appChipTextActive: {
      color: theme.primaryDark,
      fontWeight: '700',
    },
    errorText: {
      color: theme.danger,
      textAlign: 'center',
      fontSize: 14,
    },
  });
