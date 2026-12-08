import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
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
  useCreateCommuteAlertMutation,
  useSearchTripsQuery,
} from '../../api/hooks';
import { Button } from '../../components/Button';
import { OfflineBanner } from '../../components/OfflineBanner';
import { OsmMapView } from '../../components/OsmMapView';
import { PlatformDateTimePicker } from '../../components/PlatformDateTimePicker';
import { TripCard } from '../../components/TripCard';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { useLocationDraftStore } from '../../store/locationDraftStore';
import { colors, radius, spacing, touchTarget } from '../../theme';
import { formatDateTime } from '../../utils/format';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Find'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function FindScreen({ navigation, route }: Props) {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const searchPickup = useLocationDraftStore((s) => s.searchPickup);
  const searchDest = useLocationDraftStore((s) => s.searchDest);
  const setPickedLocation = useLocationDraftStore((s) => s.setPickedLocation);

  // Default departure time: now + 1 hour per Spec 4.3
  const [departAt, setDepartAt] = useState(() =>
    route.params?.departAt ? new Date(route.params.departAt) : new Date(Date.now() + 60 * 60 * 1000),
  );

  useEffect(() => {
    if (route.params?.departAt) {
      const parsed = new Date(route.params.departAt);
      if (!Number.isNaN(parsed.getTime())) {
        setDepartAt(parsed);
      }
    }
  }, [route.params?.departAt]);

  const [showTimePicker, setShowTimePicker] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [timeWindowMinutes, setTimeWindowMinutes] = useState(30);
  const [seats, setSeats] = useState(1);
  const [womenOnly, setWomenOnly] = useState(false);

  const searchParams = useMemo(() => {
    if (!searchPickup || !searchDest) {
      return null;
    }
    return {
      pickupLat: searchPickup.lat,
      pickupLng: searchPickup.lng,
      destLat: searchDest.lat,
      destLng: searchDest.lng,
      departAt: departAt.toISOString(),
      timeWindowMinutes,
      seats,
      womenOnly: womenOnly || undefined,
    };
  }, [searchPickup, searchDest, departAt, timeWindowMinutes, seats, womenOnly]);

  const query = useSearchTripsQuery(searchParams);
  const results = query.data ?? [];
  const alertsQuery = useCommuteAlertsQuery();
  const createAlert = useCreateCommuteAlertMutation();
  const [alertSavedNotice, setAlertSavedNotice] = useState(false);
  const [alertError, setAlertError] = useState<string | null>(null);

  const isWatchingRoute = useMemo(() => {
    if (!searchPickup || !searchDest) {
      return false;
    }
    return (alertsQuery.data ?? []).some(
      (a) =>
        a.isActive &&
        Math.abs(a.pickupLat - searchPickup.lat) < 0.004 &&
        Math.abs(a.pickupLng - searchPickup.lng) < 0.004 &&
        Math.abs(a.destLat - searchDest.lat) < 0.004 &&
        Math.abs(a.destLng - searchDest.lng) < 0.004,
    );
  }, [alertsQuery.data, searchPickup, searchDest]);

  const handleWatchRoute = async () => {
    if (!searchPickup || !searchDest || createAlert.isPending) {
      return;
    }
    setAlertError(null);
    try {
      await createAlert.mutateAsync({
        pickupLabel: searchPickup.label,
        pickupLat: searchPickup.lat,
        pickupLng: searchPickup.lng,
        destLabel: searchDest.label,
        destLat: searchDest.lat,
        destLng: searchDest.lng,
        womenOnly,
      });
      setAlertSavedNotice(true);
    } catch (err) {
      setAlertError(getApiErrorMessage(err, t('common.errorGeneric')));
    }
  };

  const handleSwap = () => {
    if (!searchPickup && !searchDest) {
      return;
    }
    if (searchDest) {
      setPickedLocation('searchPickup', searchDest);
    }
    if (searchPickup) {
      setPickedLocation('searchDest', searchPickup);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <OfflineBanner />
      <View style={styles.header}>
        <Text style={styles.title}>{t('find.title')}</Text>
        <View style={styles.toggleRow}>
          {(['list', 'map'] as const).map((mode) => (
            <TouchableOpacity
              key={mode}
              onPress={() => setViewMode(mode)}
              style={[styles.toggleBtn, viewMode === mode && styles.toggleBtnActive]}
            >
              <Text style={[styles.toggleText, viewMode === mode && styles.toggleTextActive]}>
                {mode === 'list' ? t('find.listView') : t('find.mapView')}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      <View style={styles.filtersBox}>
        <View style={styles.routeCard}>
          <View style={styles.routeRail}>
            <View style={[styles.railDot, styles.railPickup]} />
            <View style={styles.railLine} />
            <View style={[styles.railDot, styles.railDest]} />
          </View>
          <View style={styles.routeInputs}>
            <TouchableOpacity
              style={styles.locBtn}
              onPress={() =>
                navigation.navigate('LocationPicker', {
                  target: 'searchPickup',
                  initialLat: searchPickup?.lat,
                  initialLng: searchPickup?.lng,
                  initialLabel: searchPickup?.label,
                })
              }
            >
              <Text style={searchPickup ? styles.locBtnText : styles.locPlaceholder} numberOfLines={1}>
                {searchPickup?.label ?? t('home.fromPlaceholder')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.locBtn}
              onPress={() =>
                navigation.navigate('LocationPicker', {
                  target: 'searchDest',
                  initialLat: searchDest?.lat,
                  initialLng: searchDest?.lng,
                  initialLabel: searchDest?.label,
                })
              }
            >
              <Text style={searchDest ? styles.locBtnText : styles.locPlaceholder} numberOfLines={1}>
                {searchDest?.label ?? t('home.toPlaceholder')}
              </Text>
            </TouchableOpacity>
          </View>
          {searchPickup || searchDest ? (
            <TouchableOpacity onPress={handleSwap} style={styles.swapBtn}>
              <Text style={styles.swapText}>⇅</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChips}
        >
          <TouchableOpacity style={styles.chip} onPress={() => setShowTimePicker(true)}>
            <Text style={styles.chipText}>
              🕒 {formatDateTime(departAt.toISOString(), i18n.language)}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.chip}
            onPress={() => setTimeWindowMinutes((w) => (w === 30 ? 60 : w === 60 ? 120 : 30))}
          >
            <Text style={styles.chipText}>±{timeWindowMinutes}m</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.chip}
            onPress={() => setSeats((s) => (s >= 3 ? 1 : s + 1))}
          >
            <Text style={styles.chipText}>
              {t('find.seatsNeeded')}: {seats}
            </Text>
          </TouchableOpacity>

          {user?.gender === 'female' ? (
            <View style={styles.switchChip}>
              <Text style={styles.chipText}>{t('find.womenOnlyFilter')}</Text>
              <Switch value={womenOnly} onValueChange={setWomenOnly} />
            </View>
          ) : null}

          {searchPickup && searchDest ? (
            <TouchableOpacity
              style={[styles.chip, (isWatchingRoute || alertSavedNotice) && styles.watchChipActive]}
              onPress={() => {
                if (isWatchingRoute) {
                  navigation.navigate('SavedPlacesAlerts');
                } else {
                  void handleWatchRoute();
                }
              }}
              disabled={createAlert.isPending}
            >
              <Text
                style={[
                  styles.chipText,
                  (isWatchingRoute || alertSavedNotice) && styles.watchChipTextActive,
                ]}
              >
                {isWatchingRoute || alertSavedNotice
                  ? `✓ ${t('commute.watchingRoute')}`
                  : `🔔 ${t('commute.notifyRouteBtn')}`}
              </Text>
            </TouchableOpacity>
          ) : null}
        </ScrollView>

        {showTimePicker ? (
          <PlatformDateTimePicker
            value={departAt}
            mode="time"
            onClose={() => setShowTimePicker(false)}
            onChange={(selected) => {
              if (selected) {
                setDepartAt(selected);
              }
            }}
          />
        ) : null}
        {alertError ? <Text style={styles.alertErrorText}>{alertError}</Text> : null}
      </View>

      {!searchParams ? (
        <View style={styles.centerBox}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Text style={styles.emptyIcon}>⌖</Text>
            </View>
            <Text style={styles.centerText}>{t('find.searchPrompt')}</Text>
          </View>
        </View>
      ) : query.isLoading ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : query.isError && results.length === 0 ? (
        <View style={styles.centerBox}>
          <View style={styles.emptyCard}>
            <View style={styles.emptyIconCircle}>
              <Text style={styles.emptyIcon}>⚠️</Text>
            </View>
            <Text style={styles.centerText}>
              {getApiErrorMessage(query.error, t('common.errorGeneric'))}
            </Text>
            <Button
              title={t('common.retry')}
              variant="outline"
              onPress={() => void query.refetch()}
              style={styles.postBtn}
            />
          </View>
        </View>
      ) : viewMode === 'map' ? (
        <OsmMapView
          centerLat={searchPickup?.lat ?? 9.0108}
          centerLng={searchPickup?.lng ?? 38.7613}
          zoom={12}
          markers={results.map((trip) => ({
            id: trip.id,
            lat: trip.pickupLat,
            lng: trip.pickupLng,
            title: `${trip.pickupLabel} → ${trip.destLabel}`,
            description: `${formatDateTime(trip.departAt, i18n.language)} · ${trip.seatsAvailable} seats`,
          }))}
          onMarkerPress={(tripId) => navigation.navigate('TripDetails', { tripId })}
        />
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshing={query.isRefetching}
          onRefresh={() => void query.refetch()}
          ListHeaderComponent={
            results.length > 0 ? (
              <Text style={styles.resultsHeader}>
                {t('find.resultsCount', { count: results.length })}
              </Text>
            ) : null
          }
          renderItem={({ item }) => (
            <TripCard
              trip={item}
              onPress={() => navigation.navigate('TripDetails', { tripId: item.id })}
            />
          )}
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Text style={styles.emptyIcon}>🚕</Text>
              </View>
              <Text style={styles.emptyTitle}>{t('find.emptyTitle')}</Text>
              <Text style={styles.centerText}>{t('find.emptySubtitle')}</Text>
              <Button
                title={t('find.postOwnTrip')}
                onPress={() => navigation.navigate('PostTrip')}
                style={styles.postBtn}
              />
              <Button
                title={
                  isWatchingRoute || alertSavedNotice
                    ? `✓ ${t('commute.watchingRoute')}`
                    : `🔔 ${t('commute.notifyRouteBtn')}`
                }
                variant="outline"
                loading={createAlert.isPending}
                onPress={() => {
                  if (isWatchingRoute) {
                    navigation.navigate('SavedPlacesAlerts');
                  } else {
                    void handleWatchRoute();
                  }
                }}
                style={styles.watchEmptyBtn}
              />
              {alertSavedNotice ? (
                <Text style={styles.alertSavedText}>{t('commute.alertCreated')}</Text>
              ) : null}
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.text,
  },
  toggleRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radius.md,
    padding: 3,
  },
  toggleBtn: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    borderRadius: radius.sm,
  },
  toggleBtnActive: {
    backgroundColor: colors.surface,
  },
  toggleText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  toggleTextActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  filtersBox: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  routeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  routeRail: {
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 64,
    marginRight: spacing.sm,
  },
  railDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
  },
  railPickup: {
    backgroundColor: colors.primary,
  },
  railLine: {
    width: 2,
    flex: 1,
    backgroundColor: colors.border,
    marginVertical: 2,
  },
  railDest: {
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  routeInputs: {
    flex: 1,
    gap: spacing.xs,
  },
  locBtn: {
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  locBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  locPlaceholder: {
    fontSize: 14,
    color: colors.textMuted,
  },
  swapBtn: {
    minWidth: touchTarget.minWidth,
    minHeight: touchTarget.minHeight,
    marginLeft: spacing.xs,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  swapText: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  filterChips: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
  },
  chip: {
    minHeight: 38,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  switchChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
  },
  chipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  resultsHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  listContent: {
    padding: spacing.lg,
  },
  centerBox: {
    flex: 1,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  emptyIconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  emptyIcon: {
    fontSize: 22,
    color: colors.primaryDark,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.xs,
  },
  centerText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  postBtn: {
    marginTop: spacing.lg,
    minWidth: 180,
  },
  watchEmptyBtn: {
    marginTop: spacing.sm,
    minWidth: 220,
  },
  alertSavedText: {
    marginTop: spacing.sm,
    fontSize: 12,
    fontWeight: '600',
    color: colors.primaryDark,
    textAlign: 'center',
  },
  alertErrorText: {
    marginTop: spacing.sm,
    fontSize: 12,
    fontWeight: '600',
    color: colors.danger,
    textAlign: 'center',
  },
  watchChipActive: {
    backgroundColor: colors.primaryLight,
    borderColor: colors.primary,
  },
  watchChipTextActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
});
