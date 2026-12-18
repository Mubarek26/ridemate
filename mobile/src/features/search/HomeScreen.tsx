import { Ionicons } from '@expo/vector-icons';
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
import { PickedLocation, SavedPlaceIcon } from '../../types/api';
import { formatDateTime } from '../../utils/format';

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

export function HomeScreen({ navigation }: Props) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);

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
  const nearbyCount = (nearbyQuery.data ?? []).length;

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
              <View style={styles.heroGlowLeft} />
              <View style={styles.heroGlowRight} />

              <View style={styles.heroTopRow}>
                <TouchableOpacity
                  style={styles.brandRow}
                  onPress={() => navigation.navigate('Profile')}
                  activeOpacity={0.85}
                >
                  <Avatar
                    name={user?.fullName ?? null}
                    uri={user?.avatarUrl}
                    size={46}
                    ringColor="rgba(255,255,255,0.45)"
                  />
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
                  <Ionicons name="notifications-outline" size={21} color={colors.white} />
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
                  <Ionicons name="warning" size={16} color={colors.danger} />
                  <Text style={styles.flaggedText}>{t('common.selfFlaggedWarning')}</Text>
                </View>
              ) : null}

              <View style={styles.searchCard}>
                <View style={styles.searchHeaderRow}>
                  <Text style={styles.cardTitle}>{t('home.quickSearchTitle')}</Text>
                  <View style={styles.liveTag}>
                    <Ionicons name="sparkles" size={12} color={colors.primary} />
                    <Text style={styles.liveTagText}>Addis Ababa</Text>
                  </View>
                </View>

                <View style={styles.routeInputContainer}>
                  <View style={styles.routeRail}>
                    <View style={styles.pickupOuter}>
                      <View style={styles.pickupInner} />
                    </View>
                    <View style={styles.railConnector} />
                    <Ionicons name="location" size={16} color={colors.accent} />
                  </View>

                  <View style={styles.inputsColumn}>
                    <TouchableOpacity
                      style={styles.pickerField}
                      activeOpacity={0.78}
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
                      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                    </TouchableOpacity>

                    <TouchableOpacity
                      style={styles.pickerField}
                      activeOpacity={0.78}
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
                      <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
                    </TouchableOpacity>
                  </View>

                  {searchPickup || searchDest ? (
                    <TouchableOpacity
                      onPress={handleSwapLocations}
                      style={styles.swapBtn}
                      accessibilityRole="button"
                      accessibilityLabel="Swap pickup and destination"
                    >
                      <Ionicons name="swap-vertical" size={18} color={colors.primaryDark} />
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
                        <Ionicons
                          name="time-outline"
                          size={13}
                          color={active ? colors.primaryDark : colors.textSecondary}
                        />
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
                    icon="search"
                    onPress={handleFindPress}
                    style={styles.ctaBtn}
                  />
                  <Button
                    title={t('home.postTripButton')}
                    icon="add-circle-outline"
                    variant="secondary"
                    onPress={() => navigation.navigate('PostTrip')}
                    style={styles.ctaBtn}
                  />
                </View>
              </View>

              <View style={styles.sectionHeaderRow}>
                <Text style={styles.miniHeading}>{t('commute.savedPlacesTitle')}</Text>
                <TouchableOpacity
                  onPress={() => navigation.navigate('SavedPlacesAlerts')}
                  style={styles.manageLinkRow}
                >
                  <Text style={styles.manageLink}>{t('commute.manage')}</Text>
                  {activeAlertsCount > 0 ? (
                    <View style={styles.alertCountPill}>
                      <Ionicons name="notifications" size={11} color={colors.primaryDark} />
                      <Text style={styles.alertCountText}>{activeAlertsCount}</Text>
                    </View>
                  ) : null}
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
                    <Ionicons
                      name={getSavedPlaceIconName(sp.icon)}
                      size={14}
                      color={colors.primaryDark}
                    />
                    <Text style={styles.savedChipText}>{sp.name}</Text>
                  </TouchableOpacity>
                ))}
                <TouchableOpacity
                  style={styles.popularChip}
                  onPress={() => navigation.navigate('SavedPlacesAlerts')}
                >
                  <Ionicons name="add" size={15} color={colors.primaryDark} />
                  <Text style={styles.manageChipText}>{t('commute.addPlace')}</Text>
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
                    <Ionicons name="navigate-outline" size={14} color={colors.primary} />
                    <Text style={styles.popularChipText}>{place.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {nextUpcomingTrip ? (
                <View style={styles.upcomingCard}>
                  <View style={styles.upcomingHeader}>
                    <View style={styles.upcomingTagBadge}>
                      <Ionicons name="car-sport" size={13} color={colors.accent} />
                      <Text style={styles.upcomingTag}>{t('home.nextRideTitle')}</Text>
                    </View>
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
                      <Ionicons name="arrow-forward" size={14} color="#064E3B" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.upcomingSecondaryBtn}
                      onPress={() =>
                        navigation.navigate('TripChat', { tripId: nextUpcomingTrip.id })
                      }
                    >
                      <Ionicons name="chatbubble-ellipses-outline" size={15} color={colors.white} />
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
                  <Ionicons name="shield-checkmark" size={20} color={colors.primary} />
                </View>
                <View style={styles.safetyTextCol}>
                  <Text style={styles.safetyTitle}>{t('home.safetyCardTitle')}</Text>
                  <Text style={styles.safetyDesc}>{t('home.safetyBanner')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </TouchableOpacity>

              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{t('home.nearbyTitle')}</Text>
                {nearbyCount > 0 ? (
                  <View style={styles.countPill}>
                    <Text style={styles.countPillText}>{nearbyCount}</Text>
                  </View>
                ) : null}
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
          nearbyQuery.isLoading ? (
            <View style={styles.cardWrapper}>
              <SkeletonCardList count={2} />
            </View>
          ) : nearbyQuery.isError ? (
            <View style={styles.cardWrapper}>
              <View style={styles.emptyBox}>
                <View style={[styles.emptyIconCircle, styles.emptyErrorCircle]}>
                  <Ionicons name="alert-circle-outline" size={26} color={colors.danger} />
                </View>
                <Text style={styles.emptyText}>
                  {getApiErrorMessage(nearbyQuery.error, t('common.errorGeneric'))}
                </Text>
                <Button
                  title={t('common.retry')}
                  variant="outline"
                  icon="refresh"
                  onPress={() => void nearbyQuery.refetch()}
                  style={styles.emptyBtn}
                />
              </View>
            </View>
          ) : (
            <View style={styles.cardWrapper}>
              <View style={styles.emptyBox}>
                <View style={styles.emptyIconCircle}>
                  <Ionicons name="car-sport-outline" size={26} color={colors.primary} />
                </View>
                <Text style={styles.emptyText}>{t('home.nearbyEmpty')}</Text>
                <Button
                  title={t('home.postTripButton')}
                  variant="outline"
                  icon="add-circle-outline"
                  onPress={() => navigation.navigate('PostTrip')}
                  style={styles.emptyBtn}
                />
              </View>
            </View>
          )
        }
      />
    </SafeAreaView>
  );
}

const createStyles = (theme: ThemeColors) =>
  StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: theme.heroBg,
    },
    listContent: {
      paddingBottom: spacing.xl,
      backgroundColor: theme.background,
      flexGrow: 1,
    },
    heroBanner: {
      backgroundColor: theme.heroBg,
      paddingHorizontal: spacing.lg,
      paddingTop: spacing.md,
      paddingBottom: spacing.xxl + spacing.md,
      borderBottomLeftRadius: radius.xl + 6,
      borderBottomRightRadius: radius.xl + 6,
      overflow: 'hidden',
      position: 'relative',
    },
    heroGlowLeft: {
      position: 'absolute',
      top: -60,
      left: -40,
      width: 180,
      height: 180,
      borderRadius: 90,
      backgroundColor: theme.heroGlow,
      opacity: 0.7,
    },
    heroGlowRight: {
      position: 'absolute',
      right: -40,
      bottom: -30,
      width: 150,
      height: 150,
      borderRadius: 75,
      backgroundColor: 'rgba(16, 185, 129, 0.18)',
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
      fontSize: 21,
      fontWeight: '800',
      color: theme.white,
      letterSpacing: -0.2,
    },
    heroSubtitle: {
      fontSize: 13,
      color: '#D1FAE5',
      marginTop: 2,
      opacity: 0.92,
    },
    bellBtn: {
      minWidth: touchTarget.minWidth,
      minHeight: touchTarget.minHeight,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(255,255,255,0.14)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.18)',
      borderRadius: radius.full,
      position: 'relative',
    },
    unreadBadge: {
      position: 'absolute',
      top: 3,
      right: 3,
      minWidth: 18,
      height: 18,
      borderRadius: 9,
      backgroundColor: theme.accent,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 4,
      borderWidth: 1.5,
      borderColor: theme.heroBg,
    },
    unreadText: {
      color: theme.white,
      fontSize: 10,
      fontWeight: '800',
    },
    bodyPadding: {
      paddingHorizontal: spacing.lg,
    },
    flaggedBox: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: -spacing.lg,
      marginBottom: spacing.lg,
      backgroundColor: theme.dangerLight,
      padding: spacing.md,
      borderRadius: radius.md,
    },
    flaggedText: {
      flex: 1,
      color: theme.danger,
      fontSize: 13,
      fontWeight: '600',
    },
    searchCard: {
      marginTop: -spacing.xl - 4,
      backgroundColor: theme.surface,
      padding: spacing.lg,
      borderRadius: radius.xl,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: spacing.lg,
      ...shadows.md,
    },
    searchHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.md,
    },
    cardTitle: {
      fontSize: 17,
      fontWeight: '800',
      color: theme.text,
    },
    liveTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: theme.primarySoft,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    liveTagText: {
      fontSize: 11,
      fontWeight: '700',
      color: theme.primaryDark,
    },
    routeInputContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    routeRail: {
      width: 18,
      alignItems: 'center',
      justifyContent: 'space-between',
      height: 70,
      marginRight: spacing.sm,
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
    railConnector: {
      width: 2,
      flex: 1,
      backgroundColor: theme.borderStrong,
      marginVertical: 3,
    },
    inputsColumn: {
      flex: 1,
      gap: spacing.sm,
    },
    pickerField: {
      minHeight: touchTarget.minHeight + 2,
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
    pickerPlaceholder: {
      flex: 1,
      color: theme.textMuted,
      fontSize: 14,
      fontWeight: '500',
    },
    pickerValue: {
      flex: 1,
      color: theme.text,
      fontSize: 14,
      fontWeight: '700',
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
    timeChipsRow: {
      gap: spacing.xs + 2,
      paddingVertical: spacing.xs,
      marginBottom: spacing.sm,
    },
    timeChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      minHeight: 36,
      paddingHorizontal: spacing.md,
      borderRadius: radius.full,
      backgroundColor: theme.surfaceMuted,
      borderWidth: 1,
      borderColor: 'transparent',
    },
    timeChipActive: {
      backgroundColor: theme.primaryLight,
      borderColor: theme.primary,
    },
    timeChipText: {
      fontSize: 12,
      fontWeight: '600',
      color: theme.textSecondary,
    },
    timeChipTextActive: {
      color: theme.primaryDark,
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
      fontWeight: '800',
      color: theme.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: spacing.sm,
    },
    sectionHeaderRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    manageLinkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginBottom: spacing.sm,
    },
    manageLink: {
      fontSize: 12,
      fontWeight: '700',
      color: theme.primary,
    },
    alertCountPill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: theme.primaryLight,
      paddingHorizontal: 7,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    alertCountText: {
      fontSize: 11,
      fontWeight: '800',
      color: theme.primaryDark,
    },
    popularRow: {
      gap: spacing.sm,
      paddingBottom: spacing.lg,
    },
    popularChip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: touchTarget.minHeight - 4,
      backgroundColor: theme.surface,
      borderWidth: 1,
      borderColor: theme.border,
      borderRadius: radius.full,
      paddingHorizontal: spacing.md,
      ...shadows.sm,
    },
    savedChip: {
      borderColor: theme.primaryBorder,
      backgroundColor: theme.primaryLight,
    },
    savedChipText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.primaryDark,
    },
    manageChipText: {
      fontSize: 13,
      fontWeight: '700',
      color: theme.primaryDark,
    },
    popularChipText: {
      fontSize: 13,
      fontWeight: '600',
      color: theme.text,
    },
    upcomingCard: {
      backgroundColor: theme.heroBg,
      borderRadius: radius.lg,
      padding: spacing.lg,
      marginBottom: spacing.lg,
      borderWidth: 1,
      borderColor: theme.primaryBorder,
      ...shadows.lg,
    },
    upcomingHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: spacing.sm,
    },
    upcomingTagBadge: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 5,
      backgroundColor: 'rgba(255,255,255,0.12)',
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 4,
      borderRadius: radius.full,
    },
    upcomingTag: {
      fontSize: 11,
      fontWeight: '800',
      color: theme.white,
      textTransform: 'uppercase',
      letterSpacing: 0.4,
    },
    upcomingTime: {
      fontSize: 12,
      fontWeight: '700',
      color: '#D1FAE5',
    },
    upcomingRoute: {
      fontSize: 16,
      fontWeight: '800',
      color: theme.white,
      marginBottom: spacing.md,
    },
    upcomingActions: {
      flexDirection: 'row',
      gap: spacing.sm,
    },
    upcomingPrimaryBtn: {
      flex: 1,
      minHeight: touchTarget.minHeight,
      backgroundColor: theme.white,
      borderRadius: radius.md,
      flexDirection: 'row',
      gap: 6,
      alignItems: 'center',
      justifyContent: 'center',
    },
    upcomingPrimaryText: {
      color: '#064E3B',
      fontWeight: '800',
      fontSize: 13,
    },
    upcomingSecondaryBtn: {
      minHeight: touchTarget.minHeight,
      paddingHorizontal: spacing.lg,
      backgroundColor: 'rgba(255,255,255,0.14)',
      borderRadius: radius.md,
      flexDirection: 'row',
      gap: 6,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.22)',
    },
    upcomingSecondaryText: {
      color: theme.white,
      fontWeight: '700',
      fontSize: 13,
    },
    safetyBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.surface,
      borderRadius: radius.lg,
      padding: spacing.md,
      borderWidth: 1,
      borderColor: theme.border,
      marginBottom: spacing.lg,
      gap: spacing.md,
      ...shadows.sm,
    },
    safetyIconBadge: {
      width: 42,
      height: 42,
      borderRadius: 21,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    safetyTextCol: {
      flex: 1,
    },
    safetyTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: theme.text,
    },
    safetyDesc: {
      fontSize: 12,
      color: theme.textSecondary,
      marginTop: 2,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginBottom: spacing.md,
    },
    sectionTitle: {
      fontSize: 18,
      fontWeight: '800',
      color: theme.text,
    },
    countPill: {
      backgroundColor: theme.primaryLight,
      paddingHorizontal: spacing.sm + 2,
      paddingVertical: 2,
      borderRadius: radius.full,
    },
    countPillText: {
      fontSize: 12,
      fontWeight: '800',
      color: theme.primaryDark,
    },
    cardWrapper: {
      paddingHorizontal: spacing.lg,
    },
    emptyBox: {
      backgroundColor: theme.surface,
      padding: spacing.xl,
      borderRadius: radius.lg,
      alignItems: 'center',
      borderWidth: 1,
      borderColor: theme.border,
      ...shadows.sm,
    },
    emptyIconCircle: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: theme.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md,
    },
    emptyErrorCircle: {
      backgroundColor: theme.dangerLight,
    },
    emptyText: {
      fontSize: 14,
      color: theme.textSecondary,
      textAlign: 'center',
      marginBottom: spacing.md,
      lineHeight: 20,
    },
    emptyBtn: {
      minWidth: 180,
    },
  });
