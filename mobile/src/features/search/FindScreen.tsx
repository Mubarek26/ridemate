import { Ionicons } from '@expo/vector-icons';
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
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
import { SkeletonCardList } from '../../components/SkeletonCard';
import { TripCard } from '../../components/TripCard';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { useLocationDraftStore } from '../../store/locationDraftStore';
import {
  radius,
  shadows,
  spacing,
  ThemeColors,
  touchTarget,
  useTheme,
  useThemedStyles,
} from '../../theme';
import { formatDateTime } from '../../utils/format';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Find'>,
  NativeStackScreenProps<RootStackParamList>
>;

export function FindScreen({ navigation, route }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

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
          {(['list', 'map'] as const).map((mode) => {
            const active = viewMode === mode;
            return (
              <TouchableOpacity
                key={mode}
                onPress={() => setViewMode(mode)}
                style={[styles.toggleBtn, active && styles.toggleBtnActive]}
              >
                <Ionicons
                  name={mode === 'list' ? 'list-outline' : 'map-outline'}
                  size={15}
                  color={active ? colors.primaryDark : colors.textSecondary}
                />
                <Text style={[styles.toggleText, active && styles.toggleTextActive]}>
                  {mode === 'list' ? t('find.listView') : t('find.mapView')}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.filtersBox}>
        <View style={styles.routeCard}>
          <View style={styles.routeRail}>
            <View style={styles.pickupOuter}>
              <View style={styles.pickupInner} />
            </View>
            <View style={styles.railLine} />
            <Ionicons name="location" size={15} color={colors.accent} />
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
              <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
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
              <Ionicons name="chevron-forward" size={15} color={colors.textMuted} />
            </TouchableOpacity>
          </View>
          {searchPickup || searchDest ? (
            <TouchableOpacity onPress={handleSwap} style={styles.swapBtn}>
              <Ionicons name="swap-vertical" size={18} color={colors.primaryDark} />
            </TouchableOpacity>
          ) : null}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterChips}
        >
          <TouchableOpacity style={styles.chip} onPress={() => setShowTimePicker(true)}>
            <Ionicons name="time-outline" size={14} color={colors.primaryDark} />
            <Text style={styles.chipText}>{formatDateTime(departAt.toISOString(), i18n.language)}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.chip}
            onPress={() => setTimeWindowMinutes((w) => (w === 30 ? 60 : w === 60 ? 120 : 30))}
          >
            <Ionicons name="hourglass-outline" size={14} color={colors.primaryDark} />
            <Text style={styles.chipText}>±{timeWindowMinutes}m</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.chip}
            onPress={() => setSeats((s) => (s >= 3 ? 1 : s + 1))}
          >
            <Ionicons name="people-outline" size={14} color={colors.primaryDark} />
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
              <Ionicons
                name={isWatchingRoute || alertSavedNotice ? 'checkmark-circle' : 'notifications-outline'}
                size={14}
                color={colors.primaryDark}
              />
              <Text
                style={[
                  styles.chipText,
                  (isWatchingRoute || alertSavedNotice) && styles.watchChipTextActive,
                ]}
              >
                {isWatchingRoute || alertSavedNotice
                  ? t('commute.watchingRoute')
                  : t('commute.notifyRouteBtn')}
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
              <Ionicons name="compass-outline" size={28} color={colors.primary} />
            </View>
            <Text style={styles.centerText}>{t('find.searchPrompt')}</Text>
          </View>
        </View>
      ) : query.isLoading ? (
        <View style={styles.listContent}>
          <SkeletonCardList count={3} />
        </View>
      ) : query.isError && results.length === 0 ? (
        <View style={styles.centerBox}>
          <View style={styles.emptyCard}>
            <View style={[styles.emptyIconCircle, styles.emptyErrorCircle]}>
              <Ionicons name="alert-circle-outline" size={28} color={colors.danger} />
            </View>
            <Text style={styles.centerText}>
              {getApiErrorMessage(query.error, t('common.errorGeneric'))}
            </Text>
            <Button
              title={t('common.retry')}
              variant="outline"
              icon="refresh"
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
                <Ionicons name="car-sport-outline" size={28} color={colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>{t('find.emptyTitle')}</Text>
              <Text style={styles.centerText}>{t('find.emptySubtitle')}</Text>
              <Button
                title={t('find.postOwnTrip')}
                icon="add-circle-outline"
                onPress={() => navigation.navigate('PostTrip')}
                style={styles.postBtn}
              />
              <Button
                title={
                  isWatchingRoute || alertSavedNotice
                    ? t('commute.watchingRoute')
                    : t('commute.notifyRouteBtn')
                }
                icon={isWatchingRoute || alertSavedNotice ? 'checkmark-circle' : 'notifications-outline'}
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

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.surface,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: spacing.lg,
      paddingVertical: spacing.md,
      backgroundColor: theme.surface,
    },
    title: {
      fontSize: 23,
      fontWeight: '800',
      color: theme.text,
      letterSpacing: -0.3,
    },
    toggleRow: {
      flexDirection: 'row',
      backgroundColor: theme.surfaceMuted,
      borderRadius: radius.full,
      padding: 3,
    },
    toggleBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 34,
      paddingHorizontal: spacing.md,
      justifyContent: 'center',
      borderRadius: radius.full,
    },
    toggleBtnActive: {
      backgroundColor: theme.surface,
      ...shadows.sm,
    },
    toggleText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    toggleTextActive: {
      color: theme.primaryDark,
      fontWeight: '700',
    },
    filtersBox: {
      backgroundColor: theme.surface,
      paddingHorizontal: spacing.lg,
      paddingBottom: spacing.md,
      borderBottomWidth: 1,
      borderBottomColor: theme.border,
    },
    routeCard: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    routeRail: {
      width: 18,
      alignItems: 'center',
      justifyContent: 'space-between',
      height: 66,
      marginRight: spacing.sm,
    },
    pickupOuter: {
      width: 13,
      height: 13,
      borderRadius: 7,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pickupInner: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: theme.primary,
    },
    railLine: {
      width: 2,
      flex: 1,
      backgroundColor: theme.borderStrong,
      marginVertical: 2,
    },
    routeInputs: {
      flex: 1,
      gap: spacing.xs + 2,
    },
    locBtn: {
      minHeight: touchTarget.minHeight,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.md,
      paddingHorizontal: spacing.md,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
    },
    locBtnText: {
      flex: 1,
      fontSize: 14,
      fontWeight: '700',
      color: theme.text,
    },
    locPlaceholder: {
      flex: 1,
      fontSize: 14,
      color: theme.textMuted,
    },
    swapBtn: {
      minWidth: touchTarget.minWidth,
      minHeight: touchTarget.minHeight,
      marginLeft: spacing.xs,
      borderRadius: radius.full,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    filterChips: {
      flexDirection: 'row',
      gap: spacing.sm,
      alignItems: 'center',
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 38,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.full,
      paddingHorizontal: spacing.md,
    },
    switchChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: theme.background,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.full,
      paddingHorizontal: spacing.md,
    },
    chipText: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.text,
    },
    resultsHeader: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
      marginBottom: spacing.sm,
    },
    listContent: {
      padding: spacing.lg,
      backgroundColor: theme.background,
      flexGrow: 1,
    },
    centerBox: {
      flex: 1,
      padding: spacing.xl,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: theme.background,
    },
    emptyCard: {
      width: '100%',
      backgroundColor: theme.surface,
      borderRadius: radius.xl,
      padding: spacing.xl,
      borderWidth: 1,
      borderColor: theme.border,
      alignItems: 'center',
      ...shadows.sm,
    },
    emptyIconCircle: {
      width: 58,
      height: 58,
      borderRadius: 29,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyErrorCircle: {
      backgroundColor: theme.dangerLight,
    },
    emptyTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: theme.text,
      marginBottom: spacing.xs,
    },
    centerText: {
      fontSize: 14,
      color: theme.textSecondary,
      textAlign: 'center',
      lineHeight: 20,
    },
    postBtn: {
      marginTop: spacing.lg,
      minWidth: 200,
    },
    watchEmptyBtn: {
      marginTop: spacing.sm,
      minWidth: 220,
    },
    alertSavedText: {
      marginTop: spacing.sm,
      fontSize: 12,
      fontWeight: '600',
      color: theme.primaryDark,
      textAlign: 'center',
    },
    alertErrorText: {
      marginTop: spacing.sm,
      fontSize: 12,
      fontWeight: '600',
      color: theme.danger,
      textAlign: 'center',
    },
    watchChipActive: {
      backgroundColor: theme.primaryLight,
      borderColor: theme.primary,
    },
    watchChipTextActive: {
      color: theme.primaryDark,
      fontWeight: '700',
    },
  });
