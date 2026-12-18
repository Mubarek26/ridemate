import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useState } from 'react';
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
import {
  useCommuteAlertsQuery,
  useCreateSavedPlaceMutation,
  useDeleteCommuteAlertMutation,
  useDeleteSavedPlaceMutation,
  useSavedPlacesQuery,
  useToggleCommuteAlertMutation,
} from '../../api/hooks';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { RootStackParamList } from '../../navigation/types';
import { useLocationDraftStore } from '../../store/locationDraftStore';
import { ThemeColors, radius, shadows, spacing, touchTarget, useTheme, useThemedStyles } from '../../theme';
import { SavedPlace, SavedPlaceIcon } from '../../types/api';

type Props = NativeStackScreenProps<RootStackParamList, 'SavedPlacesAlerts'>;

const ICON_OPTIONS: SavedPlaceIcon[] = ['home', 'work', 'school', 'pin'];

function getSavedPlaceIconName(icon: SavedPlaceIcon | string): keyof typeof Ionicons.glyphMap {
  switch (icon) {
    case 'home':
      return 'home';
    case 'work':
      return 'briefcase';
    case 'school':
      return 'school';
    default:
      return 'location';
  }
}

export function SavedPlacesAlertsScreen({ navigation }: Props) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const savedPlaceDraft = useLocationDraftStore((s) => s.savedPlace);
  const clearSavedPlaceDraft = useLocationDraftStore((s) => s.clearSavedPlaceDraft);
  const setPickedLocation = useLocationDraftStore((s) => s.setPickedLocation);

  const placesQuery = useSavedPlacesQuery();
  const alertsQuery = useCommuteAlertsQuery();
  const createPlace = useCreateSavedPlaceMutation();
  const deletePlace = useDeleteSavedPlaceMutation();
  const toggleAlert = useToggleCommuteAlertMutation();
  const deleteAlert = useDeleteCommuteAlertMutation();

  const [placeName, setPlaceName] = useState('');
  const [placeIcon, setPlaceIcon] = useState<SavedPlaceIcon>('home');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSavePlace = async () => {
    if (!savedPlaceDraft) {
      return;
    }
    const finalName = placeName.trim() || savedPlaceDraft.label.split(',')[0].slice(0, 32);
    setErrorMsg(null);
    try {
      await createPlace.mutateAsync({
        name: finalName,
        label: savedPlaceDraft.label,
        lat: savedPlaceDraft.lat,
        lng: savedPlaceDraft.lng,
        icon: placeIcon,
      });
      setPlaceName('');
      clearSavedPlaceDraft();
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err, t('common.errorGeneric')));
    }
  };

  const handleUseSavedPlace = (place: SavedPlace) => {
    setPickedLocation('searchDest', {
      label: place.label,
      lat: place.lat,
      lng: place.lng,
    });
    navigation.navigate('MainTabs', { screen: 'Find' });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        {errorMsg ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMsg}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('commute.savedPlacesTitle')}</Text>
          <Text style={styles.sectionSub}>{t('commute.tapToFillDest')}</Text>

          <View style={styles.addBox}>
            <View style={styles.iconRow}>
              {ICON_OPTIONS.map((iconKey) => {
                const active = placeIcon === iconKey;
                return (
                  <TouchableOpacity
                    key={iconKey}
                    onPress={() => setPlaceIcon(iconKey)}
                    style={[styles.iconChip, active && styles.iconChipActive]}
                  >
                    <Ionicons
                      name={getSavedPlaceIconName(iconKey)}
                      size={19}
                      color={active ? colors.primaryDark : colors.textSecondary}
                    />
                  </TouchableOpacity>
                );
              })}
            </View>

            <Input
              label={t('commute.placeNameLabel')}
              value={placeName}
              onChangeText={setPlaceName}
              placeholder={t('commute.placeNamePlaceholder')}
              maxLength={40}
            />

            <TouchableOpacity
              style={styles.pickBtn}
              onPress={() =>
                navigation.navigate('LocationPicker', {
                  target: 'savedPlace',
                  initialLat: savedPlaceDraft?.lat,
                  initialLng: savedPlaceDraft?.lng,
                  initialLabel: savedPlaceDraft?.label,
                })
              }
            >
              <Ionicons
                name="location-outline"
                size={16}
                color={savedPlaceDraft ? colors.primaryDark : colors.textMuted}
              />
              <Text
                style={savedPlaceDraft ? styles.pickBtnTextActive : styles.pickBtnText}
                numberOfLines={1}
              >
                {savedPlaceDraft ? savedPlaceDraft.label : t('commute.pickLocationFirst')}
              </Text>
            </TouchableOpacity>

            <Button
              title={t('commute.savePlace')}
              icon="bookmark-outline"
              disabled={!savedPlaceDraft || createPlace.isPending}
              loading={createPlace.isPending}
              onPress={() => void handleSavePlace()}
            />
          </View>

          {placesQuery.isLoading ? (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          ) : (placesQuery.data ?? []).length === 0 ? (
            <Text style={styles.emptyText}>{t('commute.savedPlacesEmpty')}</Text>
          ) : (
            <View style={styles.itemsList}>
              {(placesQuery.data ?? []).map((place) => (
                <View key={place.id} style={styles.rowCard}>
                  <TouchableOpacity
                    style={styles.rowMain}
                    onPress={() => handleUseSavedPlace(place)}
                  >
                    <View style={styles.placeIconCircle}>
                      <Ionicons
                        name={getSavedPlaceIconName(place.icon)}
                        size={17}
                        color={colors.primaryDark}
                      />
                    </View>
                    <View style={styles.rowTextCol}>
                      <Text style={styles.rowTitle}>{place.name}</Text>
                      <Text style={styles.rowSub} numberOfLines={1}>
                        {place.label}
                      </Text>
                    </View>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void deletePlace.mutateAsync(place.id)}
                    style={styles.removeBtn}
                  >
                    <Text style={styles.removeText}>{t('commute.delete')}</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t('commute.alertsTitle')}</Text>
          <Text style={styles.sectionSub}>{t('commute.alertsSubtitle')}</Text>

          {alertsQuery.isLoading ? (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          ) : (alertsQuery.data ?? []).length === 0 ? (
            <Text style={styles.emptyText}>{t('commute.alertsEmpty')}</Text>
          ) : (
            <View style={styles.itemsList}>
              {(alertsQuery.data ?? []).map((alert) => (
                <View key={alert.id} style={styles.alertCard}>
                  <View style={styles.alertHeader}>
                    <View style={styles.rowTextCol}>
                      <Text style={styles.rowTitle} numberOfLines={2}>
                        {alert.pickupLabel} → {alert.destLabel}
                      </Text>
                      {alert.womenOnly ? (
                        <Text style={styles.womenBadge}>{t('commute.womenOnlyBadge')}</Text>
                      ) : null}
                    </View>
                    <Switch
                      value={alert.isActive}
                      onValueChange={(next) =>
                        void toggleAlert.mutateAsync({ id: alert.id, isActive: next })
                      }
                      trackColor={{ true: colors.primary }}
                    />
                  </View>

                  <View style={styles.alertActions}>
                    <TouchableOpacity
                      onPress={() => {
                        setPickedLocation('searchPickup', {
                          label: alert.pickupLabel,
                          lat: alert.pickupLat,
                          lng: alert.pickupLng,
                        });
                        setPickedLocation('searchDest', {
                          label: alert.destLabel,
                          lat: alert.destLat,
                          lng: alert.destLng,
                        });
                        navigation.navigate('MainTabs', { screen: 'Find' });
                      }}
                      style={styles.searchNowBtn}
                    >
                      <Text style={styles.searchNowText}>{t('commute.searchNow')}</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      onPress={() => void deleteAlert.mutateAsync(alert.id)}
                      style={styles.removeBtn}
                    >
                      <Text style={styles.removeText}>{t('commute.delete')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: spacing.lg, gap: spacing.lg },
  errorBox: {
    backgroundColor: colors.dangerLight,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  errorText: { color: colors.danger, fontSize: 13, fontWeight: '600' },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
    ...shadows.sm,
  },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: colors.text },
  sectionSub: { fontSize: 13, color: colors.textSecondary, marginTop: -6 },
  addBox: {
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  iconRow: { flexDirection: 'row', gap: spacing.sm },
  iconChip: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChipActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  pickBtn: {
    minHeight: touchTarget.minHeight,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  pickBtnText: { flex: 1, fontSize: 14, color: colors.textMuted },
  pickBtnTextActive: { flex: 1, fontSize: 14, color: colors.text, fontWeight: '600' },
  loader: { marginVertical: spacing.md },
  emptyText: { fontSize: 13, color: colors.textMuted, lineHeight: 19 },
  itemsList: { gap: spacing.sm },
  rowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2 },
  placeIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowTextCol: { flex: 1 },
  rowTitle: { fontSize: 14, fontWeight: '700', color: colors.text },
  rowSub: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  womenBadge: { fontSize: 11, fontWeight: '700', color: colors.primaryDark, marginTop: 4 },
  alertCard: {
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.background,
    gap: spacing.sm,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  alertActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  searchNowBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
  },
  searchNowText: { fontSize: 12, fontWeight: '700', color: colors.primaryDark },
  removeBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  removeText: { fontSize: 12, fontWeight: '700', color: colors.danger },
});
