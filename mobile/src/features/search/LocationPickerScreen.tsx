import { NativeStackScreenProps } from '@react-navigation/native-stack';
import * as Location from 'expo-location';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { apiClient } from '../../api/client';
import { useSavedPlacesQuery } from '../../api/hooks';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { OsmMapView } from '../../components/OsmMapView';
import { RootStackParamList } from '../../navigation/types';
import { useLocationDraftStore } from '../../store/locationDraftStore';
import { ThemeColors, radius, spacing, touchTarget, useTheme, useThemedStyles, webNoOutlineStyle } from '../../theme';
import { PlaceSuggestion } from '../../types/api';
import { getSavedPlaceIconEmoji } from '../../utils/format';
import { getRecentPlaces, saveRecentPlace } from '../../utils/offlineCache';

type Props = NativeStackScreenProps<RootStackParamList, 'LocationPicker'>;

// Default map center: Addis Ababa (Meskel Square)
const DEFAULT_LAT = 9.0108;
const DEFAULT_LNG = 38.7613;
const DEBOUNCE_MS = 250;

export function LocationPickerScreen({ route, navigation }: Props) {
  const { target, initialLat, initialLng, initialLabel } = route.params;
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(createStyles);
  const setPickedLocation = useLocationDraftStore((s) => s.setPickedLocation);
  const savedPlacesQuery = useSavedPlacesQuery();
  const savedPlaces = savedPlacesQuery.data ?? [];

  const [lat, setLat] = useState(initialLat ?? DEFAULT_LAT);
  const [lng, setLng] = useState(initialLng ?? DEFAULT_LNG);
  const [label, setLabel] = useState(initialLabel ?? '');
  const [searchText, setSearchText] = useState('');
  const [searchFocused, setSearchFocused] = useState(true);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [recentPlaces, setRecentPlaces] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [locating, setLocating] = useState(false);

  const searchInputRef = useRef<TextInput>(null);
  const cacheRef = useRef<Map<string, PlaceSuggestion[]>>(new Map());
  const abortRef = useRef<AbortController | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const skipNextSearchRef = useRef(false);

  useEffect(() => {
    void getRecentPlaces().then(setRecentPlaces);
    const timer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  const mergeWithRecent = useCallback(
    (query: string, remote: PlaceSuggestion[]): PlaceSuggestion[] => {
      const q = query.trim().toLowerCase();
      const matchingRecent = recentPlaces.filter((r) =>
        !q
          ? true
          : r.name.toLowerCase().includes(q) || r.subtitle.toLowerCase().includes(q),
      );
      const merged: PlaceSuggestion[] = [...matchingRecent];
      for (const item of remote) {
        const exists = merged.some(
          (m) => m.name.trim().toLowerCase() === item.name.trim().toLowerCase(),
        );
        if (!exists) {
          merged.push(item);
        }
      }
      return merged.slice(0, 8);
    },
    [recentPlaces],
  );

  const fetchSuggestions = useCallback(
    async (query: string) => {
      const trimmed = query.trim();
      const cacheKey = `${trimmed.toLowerCase()}:${lat.toFixed(2)}:${lng.toFixed(2)}`;
      const cached = cacheRef.current.get(cacheKey);
      if (cached) {
        setSuggestions(mergeWithRecent(trimmed, cached));
        setSearchError(false);
        setSearching(false);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setSearching(true);
      setSearchError(false);

      try {
        const { data } = await apiClient.get<PlaceSuggestion[]>('/trips/places/suggest', {
          params: { q: trimmed, lat, lng, limit: 8 },
          signal: controller.signal,
        });
        cacheRef.current.set(cacheKey, data);
        setSuggestions(mergeWithRecent(trimmed, data));
      } catch (err) {
        const isCanceled =
          err instanceof Error && (err.name === 'CanceledError' || err.name === 'AbortError');
        if (isCanceled) {
          return;
        }
        // Keep matching recent places visible if network fails
        const localFallback = mergeWithRecent(trimmed, []);
        setSuggestions(localFallback);
        setSearchError(localFallback.length === 0);
      } finally {
        if (abortRef.current === controller) {
          setSearching(false);
        }
      }
    },
    [lat, lng, mergeWithRecent],
  );

  useEffect(() => {
    if (skipNextSearchRef.current) {
      skipNextSearchRef.current = false;
      return;
    }

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }

    const trimmed = searchText.trim();
    if (!searchFocused && trimmed.length === 0) {
      setSuggestions([]);
      return;
    }

    // Show immediate local matches while debouncing remote lookup
    if (trimmed.length > 0) {
      const cacheKey = `${trimmed.toLowerCase()}:${lat.toFixed(2)}:${lng.toFixed(2)}`;
      const cached = cacheRef.current.get(cacheKey);
      if (cached) {
        setSuggestions(mergeWithRecent(trimmed, cached));
        setSearchError(false);
        return;
      }
      const instantLocal = mergeWithRecent(trimmed, []);
      if (instantLocal.length > 0) {
        setSuggestions(instantLocal);
      }
    }

    debounceRef.current = setTimeout(() => {
      void fetchSuggestions(searchText);
    }, trimmed.length === 0 ? 0 : DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, [searchText, searchFocused, fetchSuggestions, lat, lng, mergeWithRecent]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const useCurrentLocation = async () => {
    setSearchFocused(false);
    Keyboard.dismiss();
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      setLat(pos.coords.latitude);
      setLng(pos.coords.longitude);
      if (!label) {
        try {
          const [geo] = await Location.reverseGeocodeAsync({
            latitude: pos.coords.latitude,
            longitude: pos.coords.longitude,
          });
          if (geo) {
            const parts = [geo.street, geo.district, geo.city].filter(Boolean);
            if (parts.length > 0) {
              setLabel(parts.join(', '));
            }
          }
        } catch {
          setLabel(`${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`);
        }
      }
    } finally {
      setLocating(false);
    }
  };

  const handleSelectSuggestion = (item: PlaceSuggestion) => {
    skipNextSearchRef.current = true;
    setSearchFocused(false);
    Keyboard.dismiss();
    void saveRecentPlace(item).then(() => getRecentPlaces().then(setRecentPlaces));
    setPickedLocation(target, {
      label: item.label || item.name,
      lat: item.lat,
      lng: item.lng,
    });
    navigation.goBack();
  };

  const handleClearSearch = () => {
    setSearchText('');
    setSearchError(false);
    setSearchFocused(true);
    searchInputRef.current?.focus();
    void fetchSuggestions('');
  };

  const handleShowMap = () => {
    setSearchFocused(false);
    Keyboard.dismiss();
  };

  const handleConfirm = () => {
    const finalLabel = label.trim() || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
    setPickedLocation(target, { label: finalLabel, lat, lng });
    navigation.goBack();
  };

  const getBadgeLabel = (source: PlaceSuggestion['source']): string | null => {
    if (source === 'recent') return t('locationPicker.badgeRecent');
    if (source === 'frequent') return t('locationPicker.badgeFrequent');
    if (source === 'popular') return t('locationPicker.badgePopular');
    return null;
  };

  const showDropdown =
    searchFocused || searchText.trim().length > 0 || searching || searchError;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.safe}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.searchBar}>
          <View style={[styles.searchInputRow, searchFocused && styles.searchInputRowFocused]}>
            <Text style={styles.searchIcon}>⌕</Text>
            <TextInput
              ref={searchInputRef}
              autoFocus
              underlineColorAndroid="transparent"
              style={[styles.searchInput, webNoOutlineStyle]}
              placeholder={initialLabel || t('locationPicker.searchPlaceholder')}
              placeholderTextColor={colors.textMuted}
              value={searchText}
              onFocus={() => setSearchFocused(true)}
              onChangeText={(txt) => {
                setSearchFocused(true);
                setSearchText(txt);
              }}
              returnKeyType="search"
              autoCorrect={false}
            />
            {searching ? (
              <ActivityIndicator size="small" color={colors.primary} style={styles.rightIcon} />
            ) : searchText.length > 0 ? (
              <TouchableOpacity
                onPress={handleClearSearch}
                style={styles.clearBtn}
                accessibilityRole="button"
                accessibilityLabel="Clear search"
              >
                <Text style={styles.clearText}>✕</Text>
              </TouchableOpacity>
            ) : null}
            {searchFocused ? (
              <TouchableOpacity
                onPress={handleShowMap}
                style={styles.mapToggleBtn}
                accessibilityRole="button"
              >
                <Text style={styles.mapToggleText}>{t('find.mapView')}</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {target !== 'savedPlace' && savedPlaces.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={styles.savedChipsRow}
            >
              {savedPlaces.map((sp) => (
                <TouchableOpacity
                  key={sp.id}
                  style={styles.savedChip}
                  onPress={() => {
                    Keyboard.dismiss();
                    setPickedLocation(target, {
                      label: sp.label,
                      lat: sp.lat,
                      lng: sp.lng,
                    });
                    navigation.goBack();
                  }}
                >
                  <Text style={styles.savedChipText}>
                    {getSavedPlaceIconEmoji(sp.icon)} {sp.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          ) : null}

          {showDropdown ? (
            <View style={styles.dropdownBox}>
              {searchText.trim().length === 0 && suggestions.length > 0 ? (
                <Text style={styles.dropdownHeader}>{t('locationPicker.recentPlaces')}</Text>
              ) : null}

              {suggestions.length > 0 ? (
                <FlatList
                  data={suggestions}
                  keyExtractor={(item) => item.id}
                  style={styles.suggestionsList}
                  keyboardShouldPersistTaps="handled"
                  renderItem={({ item }) => {
                    const badge = getBadgeLabel(item.source);
                    return (
                      <TouchableOpacity
                        style={styles.suggestionRow}
                        onPress={() => handleSelectSuggestion(item)}
                        accessibilityRole="button"
                      >
                        <View style={styles.pinCircle}>
                          <Text style={styles.pinGlyph}>
                            {item.source === 'recent' ? '↺' : '⌖'}
                          </Text>
                        </View>
                        <View style={styles.suggestionTextCol}>
                          <Text style={styles.suggestionName} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.suggestionSubtitle} numberOfLines={1}>
                            {item.subtitle}
                          </Text>
                        </View>
                        {badge ? (
                          <View style={styles.sourceBadge}>
                            <Text style={styles.sourceBadgeText}>{badge}</Text>
                          </View>
                        ) : null}
                      </TouchableOpacity>
                    );
                  }}
                />
              ) : !searching && searchError ? (
                <View style={styles.stateBox}>
                  <Text style={styles.errorText}>{t('locationPicker.errorMessage')}</Text>
                  <TouchableOpacity
                    onPress={() => void fetchSuggestions(searchText)}
                    style={styles.retryBtn}
                  >
                    <Text style={styles.retryText}>{t('common.retry')}</Text>
                  </TouchableOpacity>
                </View>
              ) : !searching && searchText.trim().length > 0 ? (
                <View style={styles.stateBox}>
                  <Text style={styles.emptyTitle}>{t('locationPicker.emptyTitle')}</Text>
                  <Text style={styles.emptySubtitle}>{t('locationPicker.emptySubtitle')}</Text>
                </View>
              ) : null}
            </View>
          ) : null}
        </View>

        <View style={styles.mapWrapper}>
          <OsmMapView
            centerLat={lat}
            centerLng={lng}
            interactivePin
            onPinMove={(coords) => {
              setLat(coords.lat);
              setLng(coords.lng);
              setSearchFocused(false);
              Keyboard.dismiss();
            }}
          />

          <TouchableOpacity
            onPress={() => void useCurrentLocation()}
            style={styles.locateButton}
            disabled={locating}
          >
            <Text style={styles.locateText}>
              {locating ? t('common.loading') : t('locationPicker.useCurrentLocation')}
            </Text>
          </TouchableOpacity>
        </View>

        {!searchFocused ? (
          <View style={styles.bottomSheet}>
            <Text style={styles.hint}>{t('locationPicker.tapMapHint')}</Text>
            <Input
              label={t('locationPicker.manualLabel')}
              placeholder={t('locationPicker.manualLabelPlaceholder')}
              value={label}
              onChangeText={setLabel}
            />
            <Button title={t('locationPicker.confirmLocation')} onPress={handleConfirm} />
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const createStyles = (colors: ThemeColors) => StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  searchBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    zIndex: 20,
  },
  searchInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget.minHeight + 4,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.surfaceMuted,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  searchInputRowFocused: {
    borderColor: colors.primary,
  },
  searchIcon: {
    fontSize: 18,
    color: colors.primary,
    marginRight: spacing.sm,
  },
  searchInput: {
    flex: 1,
    minHeight: touchTarget.minHeight,
    fontSize: 15,
    color: colors.text,
  },
  rightIcon: {
    marginLeft: spacing.sm,
  },
  clearBtn: {
    minWidth: touchTarget.minWidth,
    minHeight: touchTarget.minHeight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapToggleBtn: {
    marginLeft: spacing.xs,
    paddingHorizontal: spacing.md,
    minHeight: 34,
    borderRadius: radius.full,
    backgroundColor: colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  mapToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  savedChipsRow: {
    gap: spacing.xs,
    paddingTop: spacing.xs,
  },
  savedChip: {
    backgroundColor: colors.primaryLight,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  savedChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  clearText: {
    fontSize: 15,
    color: colors.textMuted,
    fontWeight: '600',
  },
  dropdownBox: {
    marginTop: spacing.xs,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  dropdownHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    backgroundColor: colors.background,
  },
  suggestionsList: {
    maxHeight: 300,
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: touchTarget.minHeight + 8,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.surfaceMuted,
  },
  pinCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  pinGlyph: {
    fontSize: 15,
    color: colors.primaryDark,
    fontWeight: '700',
  },
  suggestionTextCol: {
    flex: 1,
  },
  suggestionName: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  suggestionSubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  sourceBadge: {
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.full,
    marginLeft: spacing.sm,
  },
  sourceBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  stateBox: {
    padding: spacing.lg,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2,
  },
  emptySubtitle: {
    fontSize: 12,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  retryBtn: {
    minHeight: touchTarget.minHeight,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    backgroundColor: colors.primaryLight,
    borderRadius: radius.full,
  },
  retryText: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primaryDark,
  },
  mapWrapper: {
    flex: 1,
    position: 'relative',
  },
  locateButton: {
    position: 'absolute',
    bottom: spacing.md,
    right: spacing.md,
    minHeight: touchTarget.minHeight,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
  },
  locateText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primaryDark,
  },
  bottomSheet: {
    padding: spacing.lg,
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
});
