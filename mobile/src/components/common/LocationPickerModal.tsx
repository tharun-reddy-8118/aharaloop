import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Camera, CameraRef, Map} from '@maplibre/maplibre-react-native';
import {useQueryClient} from '@tanstack/react-query';
import {
  AlertCircle,
  LocateFixed,
  MapPin,
  Navigation,
  Search,
  Settings,
  X,
} from 'lucide-react-native';

import {ENV} from '../../config/env';
import {useLocationStore} from '../../store/locationStore';
import {colors, radius, shadows, spacing, typography} from '../../theme/tokens';
import {
  Coordinates,
  LocationSearchResult,
  ReverseGeoPlace,
  reverseGeocodeCoords,
  searchPlaces,
} from '../../utils/geocoding';
import {PrimaryButton} from './PrimaryButton';

export const LocationPickerModal: React.FC = () => {
  const queryClient = useQueryClient();

  const pickerVisible = useLocationStore(s => s.pickerVisible);
  const coords = useLocationStore(s => s.coords);
  const source = useLocationStore(s => s.source);
  const storePlace = useLocationStore(s => s.place);
  const loading = useLocationStore(s => s.loading);
  const gpsError = useLocationStore(s => s.gpsError);
  const neverAskAgain = useLocationStore(s => s.neverAskAgain);
  const closeLocationPicker = useLocationStore(s => s.closeLocationPicker);
  const detectDeviceLocation = useLocationStore(s => s.detectDeviceLocation);
  const setManualLocation = useLocationStore(s => s.setManualLocation);

  const cameraRef = useRef<CameraRef | null>(null);
  const reverseAbortRef = useRef<AbortController | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const regionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [pinCoords, setPinCoords] = useState<Coordinates>(coords);
  const [pinPlace, setPinPlace] = useState<ReverseGeoPlace | null>(storePlace);
  const [pinLoading, setPinLoading] = useState(false);

  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<LocationSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchNotice, setSearchNotice] = useState<string | null>(null);

  const resolvePinAddress = useCallback(async (target: Coordinates) => {
    reverseAbortRef.current?.abort();
    const controller = new AbortController();
    reverseAbortRef.current = controller;
    setPinLoading(true);
    try {
      const resolved = await reverseGeocodeCoords(
        target.latitude,
        target.longitude,
        controller.signal,
      );
      if (!controller.signal.aborted && resolved) {
        setPinPlace(resolved);
      }
    } finally {
      if (!controller.signal.aborted) {
        setPinLoading(false);
      }
    }
  }, []);

  // Sync pin preview whenever modal opens or live GPS resolves
  useEffect(() => {
    if (!pickerVisible) {
      return;
    }
    setPinCoords(coords);
    setPinPlace(storePlace);
    cameraRef.current?.easeTo({
      center: [coords.longitude, coords.latitude],
      zoom: 15,
      duration: 300,
    });
    if (!storePlace) {
      resolvePinAddress(coords);
    }
  }, [coords, pickerVisible, resolvePinAddress, storePlace]);

  useEffect(() => {
    return () => {
      reverseAbortRef.current?.abort();
      searchAbortRef.current?.abort();
      if (regionTimerRef.current) {
        clearTimeout(regionTimerRef.current);
      }
    };
  }, []);

  const handleDetectGps = async () => {
    setSearchResults([]);
    setSearchNotice(null);
    const ok = await detectDeviceLocation();
    if (ok) {
      const latestCoords = useLocationStore.getState().coords;
      const latestPlace = useLocationStore.getState().place;
      setPinCoords(latestCoords);
      setPinPlace(latestPlace);
      cameraRef.current?.easeTo({
        center: [latestCoords.longitude, latestCoords.latitude],
        zoom: 15,
        duration: 350,
      });
      queryClient.invalidateQueries({queryKey: ['home-nearby']});
      queryClient.invalidateQueries({queryKey: ['nearby-listings']});
    }
  };

  const handleRunSearch = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (trimmed.length < 2) {
        setSearchResults([]);
        setSearchNotice(null);
        return;
      }
      searchAbortRef.current?.abort();
      const controller = new AbortController();
      searchAbortRef.current = controller;
      setSearching(true);
      setSearchNotice(null);
      try {
        const results = await searchPlaces(
          trimmed,
          pinCoords,
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setSearchResults(results);
          if (results.length === 0) {
            setSearchNotice(
              'No matching places found. Try another keyword or drag/tap the map pin.',
            );
          }
        }
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    },
    [pinCoords],
  );

  // Auto-search as user types >= 3 characters
  useEffect(() => {
    if (!pickerVisible) {
      return;
    }
    const trimmed = query.trim();
    if (trimmed.length < 3) {
      setSearchResults([]);
      setSearchNotice(null);
      return;
    }
    const timer = setTimeout(() => {
      handleRunSearch(trimmed);
    }, 450);
    return () => clearTimeout(timer);
  }, [handleRunSearch, pickerVisible, query]);

  const handleSelectSearchResult = (item: LocationSearchResult) => {
    Keyboard.dismiss();
    setPinCoords(item.coords);
    setPinPlace(item.place);
    setSearchResults([]);
    setSearchNotice(null);
    cameraRef.current?.easeTo({
      center: [item.coords.longitude, item.coords.latitude],
      zoom: 15,
      duration: 350,
    });
  };

  const handleMapPress = (lng: number, lat: number) => {
    const next = {latitude: lat, longitude: lng};
    setPinCoords(next);
    setPinPlace(null);
    cameraRef.current?.easeTo({
      center: [lng, lat],
      duration: 260,
    });
    resolvePinAddress(next);
  };

  const handleRegionDidChange = (
    lng: number,
    lat: number,
    userInteraction: boolean,
  ) => {
    if (!userInteraction) {
      return;
    }
    const next = {latitude: lat, longitude: lng};
    setPinCoords(next);
    if (regionTimerRef.current) {
      clearTimeout(regionTimerRef.current);
    }
    regionTimerRef.current = setTimeout(() => {
      resolvePinAddress(next);
    }, 380);
  };

  const handleConfirmPin = async () => {
    await setManualLocation(pinCoords, pinPlace);
    queryClient.invalidateQueries({queryKey: ['home-nearby']});
    queryClient.invalidateQueries({queryKey: ['nearby-listings']});
  };

  return (
    <Modal
      visible={pickerVisible}
      animationType="slide"
      onRequestClose={closeLocationPicker}>
      <SafeAreaView style={styles.safe}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle}>Choose Location</Text>
            <Text style={styles.headerSubtitle}>
              Detect device GPS or search / pin a location on map
            </Text>
          </View>
          <Pressable
            onPress={closeLocationPicker}
            hitSlop={10}
            accessibilityLabel="Close location picker"
            style={styles.closeBtn}>
            <X size={20} color={colors.textPrimary} />
          </Pressable>
        </View>

        {/* Auto-detect GPS row */}
        <View style={styles.topControls}>
          <Pressable
            onPress={() => {
              handleDetectGps();
            }}
            disabled={loading}
            style={[styles.gpsBtn, loading && styles.gpsBtnBusy]}
            accessibilityRole="button">
            {loading ? (
              <ActivityIndicator size="small" color={colors.primaryGreen} />
            ) : (
              <LocateFixed size={18} color={colors.primaryGreen} />
            )}
            <View style={styles.gpsBtnTextWrap}>
              <Text style={styles.gpsBtnTitle}>
                {loading
                  ? 'Finding Device Location & Nearest Landmark...'
                  : 'Use Current Device Location (GPS)'}
              </Text>
              <Text style={styles.gpsBtnSub} numberOfLines={1}>
                {source === 'gps' && storePlace
                  ? `Active: ${storePlace.placeName}${storePlace.landmark ? ` · Near ${storePlace.landmark}` : ''}`
                  : 'Tap to detect your phone location and nearby landmark'}
              </Text>
            </View>
          </Pressable>

          {gpsError ? (
            <View style={styles.errorBanner}>
              <AlertCircle size={16} color={colors.warningText} />
              <Text style={styles.errorText}>{gpsError}</Text>
              {neverAskAgain ? (
                <Pressable
                  onPress={() => {
                    Linking.openSettings();
                  }}
                  style={styles.settingsPill}>
                  <Settings size={13} color={colors.primaryGreen} />
                  <Text style={styles.settingsPillText}>Settings</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* Search box */}
          <View style={styles.searchRow}>
            <View style={styles.searchBox}>
              <Search size={17} color={colors.primaryGreen} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search area, street or landmark..."
                placeholderTextColor={colors.textSecondary}
                returnKeyType="search"
                onSubmitEditing={() => {
                  handleRunSearch(query);
                }}
                style={styles.searchInput}
              />
              {query.length > 0 ? (
                <Pressable
                  onPress={() => {
                    setQuery('');
                    setSearchResults([]);
                    setSearchNotice(null);
                  }}
                  hitSlop={8}>
                  <X size={16} color={colors.textSecondary} />
                </Pressable>
              ) : null}
            </View>
            <Pressable
              onPress={() => {
                handleRunSearch(query);
              }}
              style={styles.searchActionBtn}>
              {searching ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text style={styles.searchActionText}>Find</Text>
              )}
            </Pressable>
          </View>

          {searchResults.length > 0 ? (
            <ScrollView
              style={styles.resultsBox}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled>
              {searchResults.map(item => (
                <Pressable
                  key={item.id}
                  onPress={() => handleSelectSearchResult(item)}
                  style={styles.resultRow}>
                  <MapPin size={16} color={colors.primaryGreen} />
                  <View style={styles.resultTextWrap}>
                    <Text style={styles.resultTitle} numberOfLines={1}>
                      {item.place.placeName}
                    </Text>
                    {item.place.landmark ? (
                      <Text style={styles.resultLandmark} numberOfLines={1}>
                        Near {item.place.landmark}
                      </Text>
                    ) : null}
                    <Text style={styles.resultSub} numberOfLines={1}>
                      {item.place.fullAddress}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </ScrollView>
          ) : searchNotice ? (
            <Text style={styles.searchNotice}>{searchNotice}</Text>
          ) : null}
        </View>

        {/* Interactive Manual Map Pinning */}
        <View style={styles.mapContainer}>
          <Map
            style={styles.map}
            mapStyle={ENV.MAP_STYLE_URL}
            androidView="texture"
            logo={false}
            compass
            dragPan
            touchZoom
            doubleTapZoom
            touchRotate={false}
            touchPitch={false}
            attributionPosition={{top: 8, right: 8}}
            onPress={event => {
              const lngLat = event.nativeEvent?.lngLat;
              if (Array.isArray(lngLat) && lngLat.length >= 2) {
                handleMapPress(lngLat[0], lngLat[1]);
              }
            }}
            onRegionDidChange={event => {
              const evt = event.nativeEvent;
              if (evt && Array.isArray(evt.center) && evt.center.length >= 2) {
                handleRegionDidChange(
                  evt.center[0],
                  evt.center[1],
                  Boolean(evt.userInteraction),
                );
              }
            }}>
            <Camera
              ref={cameraRef}
              initialViewState={{
                center: [pinCoords.longitude, pinCoords.latitude],
                zoom: 15,
              }}
            />
          </Map>

          {/* Center Crosshair Pin Overlay */}
          <View style={styles.centerPinOverlay} pointerEvents="none">
            <View style={[styles.pinBadge, shadows.elevated]}>
              <MapPin size={22} color={colors.white} />
            </View>
            <View style={styles.pinShadowDot} />
          </View>

          <View style={[styles.mapHintPill, shadows.card]} pointerEvents="none">
            <Text style={styles.mapHintText}>
              Drag map or tap anywhere to move pin
            </Text>
          </View>

          <Pressable
            onPress={() => {
              handleDetectGps();
            }}
            style={[styles.mapLocateFab, shadows.card]}
            accessibilityLabel="Re-center on device GPS">
            <Navigation size={18} color={colors.primaryGreen} />
          </Pressable>
        </View>

        {/* Selected Pin Preview + Confirm */}
        <View style={[styles.footerCard, shadows.elevated]}>
          <View style={styles.footerInfoRow}>
            <View style={styles.footerIconCircle}>
              <MapPin size={18} color={colors.white} />
            </View>
            <View style={styles.footerTextWrap}>
              <View style={styles.footerTitleRow}>
                <Text style={styles.footerTitle} numberOfLines={1}>
                  {pinLoading
                    ? 'Resolving nearby landmark...'
                    : pinPlace?.placeName ||
                      `${pinCoords.latitude.toFixed(4)}, ${pinCoords.longitude.toFixed(4)}`}
                </Text>
                {pinLoading ? (
                  <ActivityIndicator size="small" color={colors.primaryGreen} />
                ) : null}
              </View>
              {pinPlace?.landmark ? (
                <Text style={styles.footerLandmark} numberOfLines={1}>
                  Near {pinPlace.landmark}
                </Text>
              ) : null}
              <Text style={styles.footerAddress} numberOfLines={2}>
                {pinPlace?.fullAddress ||
                  `Coordinates: ${pinCoords.latitude.toFixed(5)}, ${pinCoords.longitude.toFixed(5)}`}
              </Text>
            </View>
          </View>
          <PrimaryButton
            title="Confirm This Location"
            onPress={() => {
              handleConfirmPin();
            }}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerTextWrap: {flex: 1, marginRight: spacing.md},
  headerTitle: {...typography.h3, color: colors.textPrimary},
  headerSubtitle: {...typography.caption, color: colors.textSecondary},
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topControls: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    backgroundColor: colors.surface,
    gap: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    backgroundColor: colors.lightGreen,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.mintTint,
  },
  gpsBtnBusy: {opacity: 0.8},
  gpsBtnTextWrap: {flex: 1},
  gpsBtnTitle: {...typography.label, color: colors.deepGreen, fontSize: 13},
  gpsBtnSub: {...typography.caption, color: colors.primaryGreen, fontSize: 12},
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.warningBg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.md,
  },
  errorText: {...typography.caption, color: colors.warningText, flex: 1},
  settingsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
  settingsPillText: {...typography.caption, color: colors.primaryGreen, fontWeight: '700'},
  searchRow: {flexDirection: 'row', gap: spacing.xs + 2, alignItems: 'center'},
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 44,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    color: colors.textPrimary,
    paddingVertical: spacing.xs,
  },
  searchActionBtn: {
    backgroundColor: colors.primaryGreen,
    borderRadius: radius.md,
    minHeight: 44,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchActionText: {...typography.label, color: colors.white},
  resultsBox: {
    maxHeight: 195,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  resultTextWrap: {flex: 1},
  resultTitle: {...typography.bodyMedium, color: colors.textPrimary, fontSize: 14},
  resultLandmark: {...typography.caption, color: colors.primaryGreen, fontWeight: '700'},
  resultSub: {...typography.caption, color: colors.textSecondary},
  searchNotice: {...typography.caption, color: colors.textSecondary},
  mapContainer: {flex: 1, minHeight: 240, position: 'relative'},
  map: {flex: 1},
  centerPinOverlay: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    marginLeft: -20,
    marginTop: -44,
    alignItems: 'center',
  },
  pinBadge: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: colors.primaryGreen,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pinShadowDot: {
    width: 10,
    height: 4,
    borderRadius: radius.full,
    backgroundColor: 'rgba(15, 42, 27, 0.35)',
    marginTop: 2,
  },
  mapHintPill: {
    position: 'absolute',
    top: spacing.md,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mapHintText: {...typography.caption, color: colors.textPrimary, fontWeight: '600'},
  mapLocateFab: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  footerCard: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.md,
  },
  footerInfoRow: {flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm + 2},
  footerIconCircle: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  footerTextWrap: {flex: 1, gap: 2},
  footerTitleRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.xs},
  footerTitle: {...typography.bodyMedium, color: colors.textPrimary, fontWeight: '700', flex: 1},
  footerLandmark: {...typography.caption, color: colors.primaryGreen, fontWeight: '700'},
  footerAddress: {...typography.caption, color: colors.textSecondary},
});

