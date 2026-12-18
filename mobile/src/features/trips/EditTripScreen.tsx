import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiErrorMessage } from '../../api/client';
import { useTripActionMutation, useTripDetailsQuery } from '../../api/hooks';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { PlatformDateTimePicker } from '../../components/PlatformDateTimePicker';
import { RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { ThemeColors, radius, shadows, spacing, touchTarget, useTheme, useThemedStyles } from '../../theme';
import { formatDateTime } from '../../utils/format';

type Props = NativeStackScreenProps<RootStackParamList, 'EditTrip'>;

export function EditTripScreen({ route, navigation }: Props) {
  const { tripId } = route.params;
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const user = useAuthStore((s) => s.user);
  const tripQuery = useTripDetailsQuery(tripId);
  const actions = useTripActionMutation(tripId);
  const trip = tripQuery.data;

  const [departAt, setDepartAt] = useState<Date>(new Date());
  const [pickerMode, setPickerMode] = useState<'date' | 'time' | null>(null);
  const [seatsTotal, setSeatsTotal] = useState(3);
  const [estimatedFare, setEstimatedFare] = useState('');
  const [notes, setNotes] = useState('');
  const [womenOnly, setWomenOnly] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (trip && !hydrated) {
      setDepartAt(new Date(trip.departAt));
      setSeatsTotal(trip.seatsTotal);
      setEstimatedFare(trip.estimatedFareEtb ? String(trip.estimatedFareEtb) : '');
      setNotes(trip.notes ?? '');
      setWomenOnly(trip.womenOnly);
      setHydrated(true);
    }
  }, [trip, hydrated]);

  if (!trip) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }

  const handleSave = async () => {
    setError(null);
    const parsedFare = estimatedFare.trim() ? parseInt(estimatedFare.trim(), 10) : undefined;
    try {
      await actions.updateTrip.mutateAsync({
        departAt: departAt.toISOString(),
        seatsTotal,
        ...(parsedFare && !Number.isNaN(parsedFare) ? { estimatedFareEtb: parsedFare } : {}),
        notes: notes.trim(),
        womenOnly,
      });
      navigation.goBack();
    } catch (err) {
      setError(getApiErrorMessage(err, t('common.errorGeneric')));
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.routeSummary}>
          <Ionicons name="navigate" size={16} color={colors.primaryDark} />
          <Text style={styles.routeText}>
            {trip.pickupLabel} → {trip.destLabel}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.fieldLabel}>{t('postTrip.departAtLabel')}</Text>
          <View style={styles.dateRow}>
            <TouchableOpacity
              style={[styles.pickerBtn, styles.half]}
              onPress={() => setPickerMode('date')}
            >
              <Ionicons name="calendar-outline" size={15} color={colors.primaryDark} />
              <Text style={styles.pickerText} numberOfLines={1}>
                {formatDateTime(departAt.toISOString(), i18n.language)}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.pickerBtn, styles.half]}
              onPress={() => setPickerMode('time')}
            >
              <Ionicons name="time-outline" size={15} color={colors.primaryDark} />
              <Text style={styles.pickerText} numberOfLines={1}>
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
            {[2, 3, 4].map((num) => {
              const disabled = num < trip.seatsTaken;
              return (
                <TouchableOpacity
                  key={num}
                  disabled={disabled}
                  onPress={() => setSeatsTotal(num)}
                  style={[
                    styles.seatChip,
                    seatsTotal === num && styles.seatChipActive,
                    disabled && styles.seatChipDisabled,
                  ]}
                >
                  <Text style={[styles.seatText, seatsTotal === num && styles.seatTextActive]}>
                    {num}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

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

          {user?.gender === 'female' ? (
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>{t('postTrip.womenOnlyLabel')}</Text>
              <Switch value={womenOnly} onValueChange={setWomenOnly} />
            </View>
          ) : null}

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Button
            title={t('tripDetails.saveChanges')}
            icon="checkmark-circle"
            loading={actions.updateTrip.isPending}
            onPress={() => void handleSave()}
          />
        </View>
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
  routeSummary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.primaryLight,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  routeText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.sm,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  dateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  half: {
    flex: 1,
  },
  pickerBtn: {
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pickerText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  seatsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  seatChip: {
    flex: 1,
    minHeight: touchTarget.minHeight,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  seatChipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  seatChipDisabled: {
    opacity: 0.4,
  },
  seatText: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.text,
  },
  seatTextActive: {
    color: colors.primaryDark,
  },
  switchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  errorText: {
    color: colors.danger,
    fontSize: 14,
    marginBottom: spacing.md,
  },
});
