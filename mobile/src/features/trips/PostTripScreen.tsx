import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiErrorMessage } from '../../api/client';
import { useCreateTripMutation } from '../../api/hooks';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { PlatformDateTimePicker } from '../../components/PlatformDateTimePicker';
import { TripCard } from '../../components/TripCard';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { useLocationDraftStore } from '../../store/locationDraftStore';
import { ThemeColors, radius, shadows, spacing, touchTarget, useTheme, useThemedStyles } from '../../theme';
import { SearchTripResult } from '../../types/api';
import { formatDateTime } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'PostTrip'>;

export function PostTripScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const user = useAuthStore((s) => s.user);
  const postPickup = useLocationDraftStore((s) => s.postPickup);
  const postDest = useLocationDraftStore((s) => s.postDest);
  const setPickedLocation = useLocationDraftStore((s) => s.setPickedLocation);
  const clearPostDraft = useLocationDraftStore((s) => s.clearPostDraft);
  const createTrip = useCreateTripMutation();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [departAt, setDepartAt] = useState(() => new Date(Date.now() + 60 * 60 * 1000));
  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null);
  const [seatsTotal, setSeatsTotal] = useState(3);
  const [estimatedFare, setEstimatedFare] = useState('');
  const [notes, setNotes] = useState('');
  const [womenOnly, setWomenOnly] = useState(false);
  const [canBook, setCanBook] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [createdResult, setCreatedResult] = useState<{
    tripId: string;
    matches: SearchTripResult[];
  } | null>(null);

  const handleSwap = () => {
    if (!postPickup && !postDest) return;
    if (postDest) setPickedLocation('postPickup', postDest);
    if (postPickup) setPickedLocation('postDest', postPickup);
  };

  const applyTimeOffset = (hours: number) => {
    setDepartAt(new Date(Date.now() + hours * 60 * 60 * 1000));
  };

  const handlePublish = async () => {
    if (!postPickup || !postDest) {
      setStep(1);
      return;
    }
    setError(null);
    const parsedFare = estimatedFare.trim() ? parseInt(estimatedFare.trim(), 10) : undefined;

    try {
      const res = await createTrip.mutateAsync({
        pickupLabel: postPickup.label,
        pickupLat: postPickup.lat,
        pickupLng: postPickup.lng,
        destLabel: postDest.label,
        destLat: postDest.lat,
        destLng: postDest.lng,
        departAt: departAt.toISOString(),
        seatsTotal,
        ...(parsedFare && !Number.isNaN(parsedFare) ? { estimatedFareEtb: parsedFare } : {}),
        ...(notes.trim() ? { notes: notes.trim() } : {}),
        womenOnly,
        canBook,
      });
      clearPostDraft();
      if (res.suggestedMatches.length > 0) {
        setCreatedResult({ tripId: res.trip.id, matches: res.suggestedMatches });
      } else {
        navigation.replace('TripDetails', { tripId: res.trip.id });
      }
    } catch (err) {
      setError(getApiErrorMessage(err, t('common.errorGeneric')));
    }
  };

  if (createdResult) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
        <FlatList
          data={createdResult.matches}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.container}
          ListHeaderComponent={
            <View style={styles.matchesHeader}>
              <Text style={styles.title}>{t('postTrip.matchesTitle')}</Text>
              <Text style={styles.subtitle}>{t('postTrip.matchesSubtitle')}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TripCard
              trip={item}
              onPress={() => navigation.replace('TripDetails', { tripId: item.id })}
            />
          )}
          ListFooterComponent={
            <Button
              title={t('postTrip.goToTrip')}
              icon="arrow-forward"
              onPress={() => navigation.replace('TripDetails', { tripId: createdResult.tripId })}
            />
          }
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={90}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          {user?.isFlagged ? (
            <View style={styles.flaggedBox}>
              <Text style={styles.flaggedText}>{t('common.selfFlaggedWarning')}</Text>
            </View>
          ) : null}

          <View style={styles.stepBar}>
            {[
              { num: 1, label: t('postTrip.step1Title') },
              { num: 2, label: t('postTrip.step2Title') },
              { num: 3, label: t('postTrip.step3Title') },
            ].map((item) => {
              const active = step === item.num;
              const completed = step > item.num;
              return (
                <TouchableOpacity
                  key={item.num}
                  onPress={() => setStep(item.num as 1 | 2 | 3)}
                  style={[
                    styles.stepPill,
                    active && styles.stepPillActive,
                    completed && styles.stepPillDone,
                  ]}
                >
                  <Text
                    style={[
                      styles.stepText,
                      active && styles.stepTextActive,
                      completed && styles.stepTextDone,
                    ]}
                    numberOfLines={1}
                  >
                    {completed ? '✓' : item.num}. {item.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {step === 1 ? (
            <View style={styles.card}>
              <Text style={styles.sectionHeading}>{t('postTrip.step1Title')}</Text>
              <View style={styles.routeRow}>
                <View style={styles.routeRail}>
                  <View style={styles.pickupOuter}>
                    <View style={styles.pickupInner} />
                  </View>
                  <View style={styles.railLine} />
                  <Ionicons name="location" size={16} color={colors.accent} />
                </View>
                <View style={styles.routeInputs}>
                  <Text style={styles.fieldLabel}>{t('postTrip.pickupLabel')}</Text>
                  <TouchableOpacity
                    style={styles.locationBtn}
                    onPress={() =>
                      navigation.navigate('LocationPicker', {
                        target: 'postPickup',
                        initialLat: postPickup?.lat,
                        initialLng: postPickup?.lng,
                        initialLabel: postPickup?.label,
                      })
                    }
                  >
                    <Text style={postPickup ? styles.locationValue : styles.locationPlaceholder} numberOfLines={1}>
                      {postPickup?.label ?? t('postTrip.selectOnMap')}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  </TouchableOpacity>

                  <Text style={styles.fieldLabel}>{t('postTrip.destLabel')}</Text>
                  <TouchableOpacity
                    style={styles.locationBtn}
                    onPress={() =>
                      navigation.navigate('LocationPicker', {
                        target: 'postDest',
                        initialLat: postDest?.lat,
                        initialLng: postDest?.lng,
                        initialLabel: postDest?.label,
                      })
                    }
                  >
                    <Text style={postDest ? styles.locationValue : styles.locationPlaceholder} numberOfLines={1}>
                      {postDest?.label ?? t('postTrip.selectOnMap')}
                    </Text>
                    <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                  </TouchableOpacity>
                </View>

                {postPickup || postDest ? (
                  <TouchableOpacity onPress={handleSwap} style={styles.swapBtn}>
                    <Ionicons name="swap-vertical" size={18} color={colors.primaryDark} />
                  </TouchableOpacity>
                ) : null}
              </View>

              <Button
                title={t('common.next')}
                icon="arrow-forward"
                disabled={!postPickup || !postDest}
                onPress={() => setStep(2)}
              />
            </View>
          ) : null}

          {step === 2 ? (
            <View style={styles.card}>
              <Text style={styles.fieldLabel}>{t('postTrip.departAtLabel')}</Text>
              <View style={styles.presetRow}>
                {[
                  { label: t('home.whenIn1h'), hours: 1 },
                  { label: t('home.whenIn2h'), hours: 2 },
                ].map((p) => (
                  <TouchableOpacity
                    key={p.hours}
                    style={styles.presetChip}
                    onPress={() => applyTimeOffset(p.hours)}
                  >
                    <Ionicons name="time-outline" size={13} color={colors.primaryDark} />
                    <Text style={styles.presetText}>{p.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.dateRow}>
                <TouchableOpacity
                  style={[styles.locationBtn, styles.halfBtn]}
                  onPress={() => setPickerMode('date')}
                >
                  <Ionicons name="calendar-outline" size={15} color={colors.primaryDark} />
                  <Text style={styles.locationValue} numberOfLines={1}>
                    {formatDateTime(departAt.toISOString(), i18n.language)}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.locationBtn, styles.halfBtn]}
                  onPress={() => setPickerMode('time')}
                >
                  <Ionicons name="time-outline" size={15} color={colors.primaryDark} />
                  <Text style={styles.locationValue} numberOfLines={1}>
                    {departAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </Text>
                </TouchableOpacity>
              </View>

              {pickerMode ? (
                <PlatformDateTimePicker
                  value={departAt}
                  mode={pickerMode}
                  minimumDate={new Date()}
                  onClose={() => setPickerMode(null)}
                  onChange={(selected) => {
                    if (selected) {
                      const updated = new Date(departAt);
                      if (pickerMode === 'date') {
                        updated.setFullYear(
                          selected.getFullYear(),
                          selected.getMonth(),
                          selected.getDate(),
                        );
                      } else {
                        updated.setHours(selected.getHours(), selected.getMinutes(), 0, 0);
                      }
                      setDepartAt(updated);
                    }
                  }}
                />
              ) : null}

              <Text style={styles.fieldLabel}>{t('postTrip.seatsLabel')}</Text>
              <View style={styles.seatsRow}>
                {[2, 3, 4].map((num) => (
                  <TouchableOpacity
                    key={num}
                    onPress={() => setSeatsTotal(num)}
                    style={[styles.seatChip, seatsTotal === num && styles.seatChipActive]}
                  >
                    <Text style={[styles.seatText, seatsTotal === num && styles.seatTextActive]}>
                      {num}
                    </Text>
                    <Text style={styles.seatSub}>
                      {t('postTrip.seatsOption', { count: num })}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <View style={styles.navRow}>
                <Button
                  title={t('common.back')}
                  variant="outline"
                  onPress={() => setStep(1)}
                  style={styles.halfBtn}
                />
                <Button
                  title={t('common.next')}
                  icon="arrow-forward"
                  onPress={() => setStep(3)}
                  style={styles.halfBtn}
                />
              </View>
            </View>
          ) : null}

          {step === 3 ? (
            <View style={styles.card}>
              <Input
                label={t('postTrip.estimatedFareLabel')}
                placeholder={t('postTrip.estimatedFarePlaceholder')}
                keyboardType="number-pad"
                value={estimatedFare}
                onChangeText={setEstimatedFare}
              />

              <Input
                label={t('postTrip.notesLabel')}
                placeholder={t('postTrip.notesPlaceholder')}
                multiline
                numberOfLines={3}
                value={notes}
                onChangeText={setNotes}
              />

              <View style={styles.switchRow}>
                <Text style={styles.switchLabel}>{t('postTrip.canBookLabel')}</Text>
                <Switch value={canBook} onValueChange={setCanBook} />
              </View>

              {user?.gender === 'female' ? (
                <View style={styles.switchRow}>
                  <Text style={styles.switchLabel}>{t('postTrip.womenOnlyLabel')}</Text>
                  <Switch value={womenOnly} onValueChange={setWomenOnly} />
                </View>
              ) : null}

              {error ? <Text style={styles.errorText}>{error}</Text> : null}

              <View style={styles.navRow}>
                <Button
                  title={t('common.back')}
                  variant="outline"
                  onPress={() => setStep(2)}
                  style={styles.halfBtn}
                />
                <Button
                  title={t('postTrip.publishTrip')}
                  icon="checkmark-circle"
                  loading={createTrip.isPending}
                  onPress={() => void handlePublish()}
                  style={styles.halfBtn}
                />
              </View>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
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
  },
  matchesHeader: {
    marginBottom: spacing.md,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  subtitle: {
    fontSize: 14,
    color: colors.textSecondary,
  },
  flaggedBox: {
    backgroundColor: colors.dangerLight,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.md,
  },
  flaggedText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  stepBar: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.lg,
  },
  stepPill: {
    flex: 1,
    minHeight: 40,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  stepPillActive: {
    backgroundColor: colors.primary,
    ...shadows.sm,
  },
  stepPillDone: {
    backgroundColor: colors.primaryLight,
  },
  stepText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  stepTextActive: {
    color: colors.white,
    fontWeight: '800',
  },
  stepTextDone: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  sectionHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
    marginBottom: spacing.md,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  routeRail: {
    width: 18,
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 112,
    marginRight: spacing.sm,
    marginTop: 8,
  },
  pickupOuter: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupInner: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.primary,
  },
  railLine: {
    width: 2,
    flex: 1,
    backgroundColor: colors.borderStrong,
    marginVertical: 3,
  },
  routeInputs: {
    flex: 1,
  },
  swapBtn: {
    minWidth: touchTarget.minWidth,
    minHeight: touchTarget.minHeight,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  locationBtn: {
    minHeight: touchTarget.minHeight + 2,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginBottom: spacing.md,
  },
  locationPlaceholder: {
    flex: 1,
    color: colors.textMuted,
    fontSize: 14,
  },
  locationValue: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
  },
  presetRow: {
    flexDirection: 'row',
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  presetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
  },
  presetText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  dateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  halfBtn: {
    flex: 1,
  },
  seatsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  seatChip: {
    flex: 1,
    minHeight: 68,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
  },
  seatChipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  seatText: {
    fontSize: 19,
    fontWeight: '800',
    color: colors.text,
  },
  seatTextActive: {
    color: colors.primaryDark,
  },
  seatSub: {
    fontSize: 11,
    color: colors.textSecondary,
    marginTop: 2,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
    flex: 1,
    paddingRight: spacing.sm,
  },
  navRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    marginBottom: spacing.md,
  },
});
