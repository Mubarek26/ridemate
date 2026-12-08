import { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import { CompositeScreenProps } from '@react-navigation/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getApiErrorMessage } from '../../api/client';
import {
  useCommuteAlertsQuery,
  useMyTripsQuery,
  useNearbyTripsQuery,
  useNotificationsQuery,
  useSavedPlacesQuery,
} from '../../api/hooks';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { OfflineBanner } from '../../components/OfflineBanner';
import { SafetyTipsModal } from '../../components/SafetyTipsModal';
import { TripCard } from '../../components/TripCard';
import { MainTabParamList, RootStackParamList } from '../../navigation/types';
import { useAuthStore } from '../../store/authStore';
import { useLocationDraftStore } from '../../store/locationDraftStore';
import { colors, radius, spacing, touchTarget } from '../../theme';
import { PickedLocation } from '../../types/api';
import { formatDateTime, getSavedPlaceIconEmoji } from '../../utils/format';

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>;

const ADDIS_LAT = 9.0108;
const ADDIS_LNG = 38.7613;

const POPULAR_DESTINATIONS: PickedLocation[] = [
  { label: 'Bole Medhanialem', lat: 8.9974, lng: 38.7868 },
  { label: 'Meskel Square', lat: 9.0108, lng: 38.7613 },
  { label: 'Bole Airport', lat: 8.9779, lng: 38.7993 },
  { label: 'Megenagna', lat: 9.0205, lng: 38.8017 },
  { label: 'Piassa', lat: 9.0331, lng: 38.7501 },
  { label: 'CMC', lat: 9.0209, lng: 38.8421 },
];

type TimePreset = '1h' | '2h' | 'evening' | 'tomorrow';

function resolvePresetDate(preset: TimePreset): Date {
  const now = new Date();
  if (preset === '1h') {
    return new Date(now.getTime() + 60 * 60 * 1000);
  }
  if (preset === '2h') {
    return new Date(now.getTime() + 2 * 60 * 60 * 1000);
  }
  if (preset === 'evening') {
    const evening = new Date(now);
    evening.setHours(18, 0, 0, 0);
    if (evening.getTime() <= now.getTime()) {
      evening.setDate(evening.getDate() + 1);
    }
    return evening;
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(8, 0, 0, 0);
  return tomorrow;
}

export function HomeScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const safetyTipsSeen = useAuthStore((s) => s.safetyTipsSeen);
  const markSafetyTipsSeen = useAuthStore((s) => s.markSafetyTipsSeen);

  const searchPickup = useLocationDraftStore((s) => s.searchPickup);
  const searchDest = useLocationDraftStore((s) => s.searchDest);
  const setPickedLocation = useLocationDraftStore((s) => s.setPickedLocation);

  const [coords, setCoords] = useState({ lat: ADDIS_LAT, lng: ADDIS_LNG });
  const [timePreset, setTimePreset] = useState<TimePreset>('1h');
  const [showSafetyModal, setShowSafetyModal] = useState(!safetyTipsSeen);

  useEffect(() => {
    if (!safetyTipsSeen) {
      setShowSafetyModal(true);
    }
  }, [safetyTipsSeen]);

  useEffect(() => {
    void (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          });
          const { latitude, longitude } = pos.coords;
          // Ignore out-of-region emulator default GPS (e.g. Mountain View, CA) so Ethiopian rides stay visible
          const inEthiopia =
            latitude >= 3.2 && latitude <= 15.0 && longitude >= 32.8 && longitude <= 48.2;
          if (inEthiopia) {
            setCoords({ lat: latitude, lng: longitude });
          }
        }
      } catch {
        // Keep default Addis Ababa coordinates if location service is unavailable
      }
    })();
  }, []);

  const nearbyQuery = useNearbyTripsQuery(coords.lat, coords.lng);
  const upcomingQuery = useMyTripsQuery('upcoming');
  const notificationsQuery = useNotificationsQuery();
  const savedPlacesQuery = useSavedPlacesQuery();
  const commuteAlertsQuery = useCommuteAlertsQuery();
  const savedPlaces = savedPlacesQuery.data ?? [];
  const activeAlertsCount = (commuteAlertsQuery.data ?? []).filter((a) => a.isActive).length;

  const unreadCount = useMemo(
    () => (notificationsQuery.data ?? []).filter((n) => !n.readAt).length,
    [notificationsQuery.data],
  );

  const nextUpcomingTrip = upcomingQuery.data?.[0] ?? null;
  const firstName = user?.fullName?.trim().split(/\s+/)[0];

  const closeSafetyModal = () => {
    setShowSafetyModal(false);
    void markSafetyTipsSeen();
  };

  const handleSwapLocations = () => {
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

  const handleFindPress = () => {
    const departAt = resolvePresetDate(timePreset).toISOString();
    navigation.navigate('Find', { departAt });
  };

  const handleQuickDestination = (dest: PickedLocation) => {
    if (!searchPickup) {
      setPickedLocation('searchPickup', {
        label: 'Current area',
        lat: coords.lat,
        lng: coords.lng,
      });
    }
    setPickedLocation('searchDest', dest);
    navigation.navigate('Find', { departAt: resolvePresetDate(timePreset).toISOString() });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <OfflineBanner />
      <SafetyTipsModal visible={showSafetyModal} onClose={closeSafetyModal} />

      <FlatList
        data={nearbyQuery.data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={nearbyQuery.isRefetching || upcomingQuery.isRefetching}
            onRefresh={() => {
              void nearbyQuery.refetch();
              void upcomingQuery.refetch();
              void notificationsQuery.refetch();
            }}
          />
        }
        ListHeaderComponent={
          <View>
            <View style={styles.heroBanner}>
              <View style={styles.heroTopRow}>
                <TouchableOpacity
                  style={styles.brandRow}
                  onPress={() => navigation.navigate('Profile')}
                  activeOpacity={0.8}
                >
                  <Avatar name={user?.fullName ?? null} uri={user?.avatarUrl} size={42} />
                  <View style={styles.heroTextCol}>
                    <Text style={styles.greeting} numberOfLines={1}>
                      {firstName
                        ? t('home.greetingNamed', { name: firstName })
                        : t('home.greeting')}
                    </Text>
                    <Text style={styles.heroSubtitle} numberOfLines={1}>
                      {t('home.subtitle')}
                    </Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => navigation.navigate('Notifications')}
                  style={styles.bellBtn}
                  accessibilityRole="button"
                  accessibilityLabel={t('notifications.title')}
                >
                  <Text style={styles.bellIcon}>🔔</Text>
                  {unreadCount > 0 ? (
                    <View style={styles.unreadBadge}>
                      <Text style={styles.unreadText}>
                        {unreadCount > 9 ? '9+' : unreadCount}
                      </Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.bodyPadding}>
              {user?.isFlagged ? (
                <View style={styles.flaggedBox}>
                  <Text style={styles.flaggedText}>{t('common.selfFlaggedWarning')}</Text>
                </View>
              ) : null}

              <View style={styles.searchCard}>
                <Text style={styles.cardTitle}>{t('home.quickSearchTitle')}</Text>

                <View style={styles.routeInputContainer}>
                  <View style={styles.routeRail}>
                    <View style={[styles.railDot, styles.railDotPickup]} />
                    <View style={styles.railConnector} />
                    <View style={[styles.railDot, styles.railDotDest]} />
                  </View>

                  <View style={styles.inputsColumn}>
                    <TouchableOpacity
                      style={styles.pickerField}
                      onPress={() =>
                        navigation.navigate('LocationPicker', {
                          target: 'searchPickup',
                          initialLat: searchPickup?.lat ?? coords.lat,
                          initialLng: searchPickup?.lng ?? coords.lng,
                          initialLabel: searchPickup?.label,
                        })
                      }
                    >
                      <Text
                        style={searchPickup ? styles.pickerValue : styles.pickerPlaceholder}
                        numberOfLines={1}
                      >
                        {searchPickup?.label ?? t('home.fromPlaceholder')}
                      </Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.pickerField}
                      onPress={() =>
                        navigation.navigate('LocationPicker', {
                          target: 'searchDest',
                          initialLat: searchDest?.lat ?? coords.lat,
                          initialLng: searchDest?.lng ?? coords.lng,
                          initialLabel: searchDest?.label,
                        })
                      }
                    >
                      <Text
                        style={searchDest ? styles.pickerValue : styles.pickerPlaceholder}
                        numberOfLines={1}
                      >
                        {searchDest?.label ?? t('home.toPlaceholder')}
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {searchPickup || searchDest ? (
                    <TouchableOpacity
                      onPress={handleSwapLocations}
                      style={styles.swapBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Swap pickup and destination"
                    >
                      <Text style={styles.swapText}>⇅</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.timeChipsRow}
                >
                  {(
                    [
                      { key: '1h', label: t('home.whenIn1h') },
                      { key: '2h', label: t('home.whenIn2h') },
                      { key: 'evening', label: t('home.whenEvening') },
                      { key: 'tomorrow', label: t('home.whenTomorrow') },
                    ] as const
                  ).map((item) => {
                    const active = timePreset === item.key;
                    return (
                      <TouchableOpacity
                        key={item.key}
                        onPress={() => setTimePreset(item.key)}
                        style={[styles.timeChip, active && styles.timeChipActive]}
                      >
                        <Text style={[styles.timeChipText, active && styles.timeChipTextActive]}>
                          {item.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <View style={styles.ctaRow}>
                  <Button
                    title={t('home.searchButton')}
                    onPress={handleFindPress}
                    style={styles.ctaBtn}
                  />
                  <Button
                    title={t('home.postTripButton')}
                    variant="secondary"
                    onPress={() => navigation.navigate('PostTrip')}
                    style={styles.ctaBtn}
                  />
                </View>
              </View>

              <View style={styles.sectionHeaderRow}>
                <Text style={styles.miniHeading}>{t('commute.savedPlacesTitle')}</Text>
                <TouchableOpacity onPress={() => navigation.navigate('SavedPlacesAlerts')}>
                  <Text style={styles.manageLink}>
                    {t('commute.manage')}
                    {activeAlertsCount > 0 ? ` (${activeAlertsCount} 🔔)` : ''}
                  </Text>
                </TouchableOpacity>
              </View>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.popularRow}
              >
                {savedPlaces.map((sp) => (
                  <TouchableOpacity
                    key={sp.id}
                    style={[styles.popularChip, styles.savedChip]}
                    onPress={() =>
                      handleQuickDestination({
                        label: sp.label,
                        lat: sp.lat,
                        lng: sp.lng,
                      })
                    }
                  >
                    <Text style={styles.popularChipText}>
                      {getSavedPlaceIconEmoji(sp.icon)} {sp.name}
                    </Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={styles.popularChip}
                  onPress={() => navigation.navigate('SavedPlacesAlerts')}
                >
                  <Text style={styles.manageChipText}>+ {t('commute.addPlace')}</Text>
                </TouchableOpacity>
              </ScrollView>

              <Text style={styles.miniHeading}>{t('home.popularDestinations')}</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.popularRow}
              >
                {POPULAR_DESTINATIONS.map((place) => (
                  <TouchableOpacity
                    key={place.label}
                    style={styles.popularChip}
                    onPress={() => handleQuickDestination(place)}
                  >
                    <Text style={styles.popularChipText}>⌖ {place.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {nextUpcomingTrip ? (
                <View style={styles.upcomingCard}>
                  <View style={styles.upcomingHeader}>
                    <Text style={styles.upcomingTag}>{t('home.nextRideTitle')}</Text>
                    <Text style={styles.upcomingTime}>
                      {formatDateTime(nextUpcomingTrip.departAt, i18n.language)}
                    </Text>
                  </View>
                  <Text style={styles.upcomingRoute} numberOfLines={1}>
                    {nextUpcomingTrip.pickupLabel} → {nextUpcomingTrip.destLabel}
                  </Text>
                  <View style={styles.upcomingActions}>
                    <TouchableOpacity
                      style={styles.upcomingPrimaryBtn}
                      onPress={() =>
                        navigation.navigate('TripDetails', { tripId: nextUpcomingTrip.id })
                      }
                    >
                      <Text style={styles.upcomingPrimaryText}>{t('tripDetails.title')}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.upcomingSecondaryBtn}
                      onPress={() =>
                        navigation.navigate('TripChat', { tripId: nextUpcomingTrip.id })
                      }
                    >
                      <Text style={styles.upcomingSecondaryText}>
                        {t('home.openChatShort')}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : null}

              <TouchableOpacity
                style={styles.safetyBanner}
                onPress={() => setShowSafetyModal(true)}
                activeOpacity={0.85}
              >
                <View style={styles.safetyIconBadge}>
                  <Text style={styles.safetyIcon}>🛡</Text>
                </View>
                <View style={styles.safetyTextCol}>
                  <Text style={styles.safetyTitle}>{t('home.safetyCardTitle')}</Text>
                  <Text style={styles.safetyDesc}>{t('home.safetyBanner')}</Text>
                </View>
                <Text style={styles.safetyChevron}>›</Text>
              </TouchableOpacity>

              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{t('home.nearbyTitle')}</Text>
              </View>
            </View>
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.cardWrapper}>
            <TripCard
              trip={item}
              onPress={() => navigation.navigate('TripDetails', { tripId: item.id })}
            />
          </View>
        )}
        ListEmptyComponent={
          nearbyQuery.isError ? (
            <View style={styles.cardWrapper}>
              <View style={styles.emptyBox}>
                <Text style={styles.emptyText}>
                  {getApiErrorMessage(nearbyQuery.error, t('common.errorGeneric'))}
                </Text>
                <Button
                  title={t('common.retry')}
                  variant="outline"
                  onPress={() => void nearbyQuery.refetch()}
                  style={styles.emptyBtn}
                />
              </View>
            </View>
          ) : !nearbyQuery.isLoading ? (
            <View style={styles.cardWrapper}>
              <View style={styles.emptyBox}>
                <View style={styles.emptyIconCircle}>
                  <Text style={styles.emptyIcon}>🚕</Text>
                </View>
                <Text style={styles.emptyText}>{t('home.nearbyEmpty')}</Text>
                <Button
                  title={t('home.postTripButton')}
                  variant="outline"
                  onPress={() => navigation.navigate('PostTrip')}
                  style={styles.emptyBtn}
                />
              </View>
            </View>
          ) : null
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  listContent: {
    paddingBottom: spacing.xl,
  },
  heroBanner: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xxl + spacing.md,
    borderBottomLeftRadius: radius.lg + 8,
    borderBottomRightRadius: radius.lg + 8,
  },
  heroTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.md,
  },
  brandRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  heroTextCol: {
    flex: 1,
  },
  greeting: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.white,
  },
  heroSubtitle: {
    fontSize: 13,
    color: colors.primaryLight,
    marginTop: 2,
  },
  bellBtn: {
    minWidth: touchTarget.minWidth,
    minHeight: touchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
    borderRadius: radius.full,
    position: 'relative',
  },
  bellIcon: {
    fontSize: 18,
  },
  unreadBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  unreadText: {
    color: colors.white,
    fontSize: 10,
    fontWeight: '800',
  },
  bodyPadding: {
    paddingHorizontal: spacing.lg,
  },
  flaggedBox: {
    marginTop: -spacing.lg,
    marginBottom: spacing.lg,
    backgroundColor: colors.dangerLight,
    padding: spacing.md,
    borderRadius: radius.md,
  },
  flaggedText: {
    color: colors.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  searchCard: {
    marginTop: -spacing.xl,
    backgroundColor: colors.surface,
    padding: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.md,
  },
  routeInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  routeRail: {
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 68,
    marginRight: spacing.sm,
  },
  railDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  railDotPickup: {
    backgroundColor: colors.primary,
  },
  railConnector: {
    width: 2,
    flex: 1,
    backgroundColor: colors.border,
    marginVertical: 3,
  },
  railDotDest: {
    backgroundColor: colors.accent,
    borderRadius: 2,
  },
  inputsColumn: {
    flex: 1,
    gap: spacing.sm,
  },
  pickerField: {
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  pickerPlaceholder: {
    color: colors.textMuted,
    fontSize: 14,
  },
  pickerValue: {
    color: colors.text,
    fontSize: 14,
    fontWeight: '600',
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
    fontSize: 18,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  timeChipsRow: {
    gap: spacing.xs,
    paddingVertical: spacing.xs,
    marginBottom: spacing.sm,
  },
  timeChip: {
    minHeight: 36,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceMuted,
    justifyContent: 'center',
  },
  timeChipActive: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  timeChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  timeChipTextActive: {
    color: colors.primaryDark,
    fontWeight: '700',
  },
  ctaRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  ctaBtn: {
    flex: 1,
  },
  miniHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.textSecondary,
    marginBottom: spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  manageLink: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
    marginBottom: spacing.sm,
  },
  savedChip: {
    borderColor: colors.primary,
    backgroundColor: colors.primaryLight,
  },
  manageChipText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  popularRow: {
    gap: spacing.sm,
    paddingBottom: spacing.lg,
  },
  popularChip: {
    minHeight: touchTarget.minHeight - 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  popularChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  upcomingCard: {
    backgroundColor: colors.primaryLight,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.primary,
    marginBottom: spacing.lg,
  },
  upcomingHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  upcomingTag: {
    fontSize: 12,
    fontWeight: '800',
    color: colors.primaryDark,
    textTransform: 'uppercase',
  },
  upcomingTime: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  upcomingRoute: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    marginBottom: spacing.sm,
  },
  upcomingActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  upcomingPrimaryBtn: {
    flex: 1,
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.primary,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upcomingPrimaryText: {
    color: colors.white,
    fontWeight: '700',
    fontSize: 13,
  },
  upcomingSecondaryBtn: {
    minHeight: touchTarget.minHeight,
    paddingHorizontal: spacing.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  upcomingSecondaryText: {
    color: colors.primaryDark,
    fontWeight: '700',
    fontSize: 13,
  },
  safetyBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  safetyIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safetyIcon: {
    fontSize: 18,
  },
  safetyTextCol: {
    flex: 1,
  },
  safetyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  safetyDesc: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  safetyChevron: {
    fontSize: 22,
    color: colors.textMuted,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.text,
  },
  cardWrapper: {
    paddingHorizontal: spacing.lg,
  },
  emptyBox: {
    backgroundColor: colors.surface,
    padding: spacing.xl,
    borderRadius: radius.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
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
    fontSize: 24,
  },
  emptyText: {
    fontSize: 14,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  emptyBtn: {
    minWidth: 180,
  },
});
