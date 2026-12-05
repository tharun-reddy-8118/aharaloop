import React, {useMemo, useState} from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useQuery} from '@tanstack/react-query';
import {
  ChevronRight,
  Leaf,
  List,
  Map as MapIcon,
  MapPin,
  Navigation,
  X,
} from 'lucide-react-native';

import {listingsApi} from '../../../api/endpoints/listings.api';
import {ApiError} from '../../../api/interceptors';
import {FoodCard} from '../../../components/cards/FoodCard';
import {
  AppHeader,
  CommunityMap,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '../../../components/common';
import {useCurrentLocation} from '../../../hooks/useCurrentLocation';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';
import {FoodCategory} from '../../../types/models';
import {openDirectionsInMaps} from '../../../utils/maps';

type Nav = NativeStackNavigationProp<AppStackParamList>;

const RADII = [2, 5, 10, 25];
const CATEGORIES: Array<{label: string; value?: FoodCategory}> = [
  {label: 'All', value: undefined},
  {label: 'Cooked', value: 'COOKED_MEALS'},
  {label: 'Bread & Bakes', value: 'BAKERY'},
  {label: 'Fruits', value: 'FRUITS'},
  {label: 'Produce', value: 'VEGETABLES'},
  {label: 'Rations', value: 'GROCERIES'},
  {label: 'Packaged', value: 'PACKAGED_FOOD'},
];

export const ExploreScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const {
    coords,
    permissionDenied,
    openLocationPicker,
    placeName,
    landmark,
  } = useCurrentLocation();
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');
  const [radiusKm, setRadiusKm] = useState<number>(10);
  const [category, setCategory] = useState<FoodCategory | undefined>(undefined);
  const [vegOnly, setVegOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const {data, isLoading, isRefetching, error, refetch} = useQuery({
    queryKey: [
      'nearby-listings',
      coords.latitude.toFixed(3),
      coords.longitude.toFixed(3),
      radiusKm,
      category ?? 'ALL',
      vegOnly,
    ],
    queryFn: () =>
      listingsApi.discoverNearby({
        latitude: coords.latitude,
        longitude: coords.longitude,
        radius_km: radiusKm,
        category,
        is_vegetarian: vegOnly ? true : undefined,
        page: 1,
        page_size: 30,
      }),
    staleTime: 30_000,
  });

  const items = useMemo(() => data?.items ?? [], [data?.items]);

  const markers = useMemo(
    () =>
      items.map(item => ({
        id: item.id,
        latitude: item.latitude,
        longitude: item.longitude,
        title: item.title,
        badgeText: `${item.remaining_quantity} ${item.quantity_unit}`,
      })),
    [items],
  );

  const selectedListing = useMemo(
    () => items.find(item => item.id === selectedId) ?? items[0] ?? null,
    [items, selectedId],
  );

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader
        variant="hero"
        title="Explore Surplus"
        subtitle={
          landmark
            ? `Near ${landmark} · ${data?.total ?? 0} shares within ${radiusKm} km`
            : placeName
              ? `${placeName} · ${data?.total ?? 0} shares within ${radiusKm} km`
              : `${data?.total ?? 0} community shares within ${radiusKm} km`
        }
        rightSlot={
          <Pressable
            onPress={() => setViewMode(m => (m === 'list' ? 'map' : 'list'))}
            accessibilityRole="button"
            style={styles.toggleBtn}
            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
            {viewMode === 'list' ? (
              <MapIcon size={18} color={colors.primaryGreen} />
            ) : (
              <List size={18} color={colors.primaryGreen} />
            )}
            <Text style={styles.toggleText}>
              {viewMode === 'list' ? 'Map' : 'List'}
            </Text>
          </Pressable>
        }
      />

      {permissionDenied ? (
        <Pressable onPress={openLocationPicker} style={styles.permBanner}>
          <MapPin size={16} color={colors.warningText} />
          <Text style={styles.permText}>
            Location access off — tap to detect GPS, search, or drop a map pin.
          </Text>
        </Pressable>
      ) : null}

      <View style={styles.filtersWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          <Pressable
            onPress={openLocationPicker}
            style={styles.chip}
            accessibilityRole="button">
            <MapPin size={13} color={colors.primaryGreen} />
            <Text style={styles.chipText}>
              {placeName ? 'Change Area' : 'Set Location'}
            </Text>
          </Pressable>
          {RADII.map(r => (
            <Pressable
              key={r}
              onPress={() => setRadiusKm(r)}
              style={[styles.chip, radiusKm === r && styles.chipActive]}>
              <Text
                style={[styles.chipText, radiusKm === r && styles.chipTextActive]}>
                {r} km
              </Text>
            </Pressable>
          ))}
          <Pressable
            onPress={() => setVegOnly(v => !v)}
            style={[styles.chip, vegOnly && styles.chipActive]}>
            <Leaf
              size={13}
              color={vegOnly ? colors.white : colors.primaryGreen}
            />
            <Text style={[styles.chipText, vegOnly && styles.chipTextActive]}>
              Veg Only
            </Text>
          </Pressable>
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}>
          {CATEGORIES.map(cat => {
            const active = category === cat.value;
            return (
              <Pressable
                key={cat.label}
                onPress={() => setCategory(cat.value)}
                style={[styles.chip, active && styles.chipActive]}>
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <View style={styles.padded}>
          <LoadingSkeleton height={130} />
          <LoadingSkeleton height={130} />
          <LoadingSkeleton height={130} />
        </View>
      ) : error ? (
        <ErrorState
          message={(error as unknown as ApiError).message ?? 'Failed to load nearby food'}
          onRetry={() => refetch()}
        />
      ) : viewMode === 'map' ? (
        <View style={styles.mapWrap}>
          <CommunityMap
            center={coords}
            zoom={12}
            markers={markers}
            selectedMarkerId={selectedListing?.id ?? null}
            onSelectMarker={setSelectedId}
          />

          {selectedListing ? (
            <View style={[styles.floatingCard, shadows.elevated]}>
              <View style={styles.previewHeader}>
                <View style={styles.previewTextWrap}>
                  <Text style={styles.previewTitle} numberOfLines={1}>
                    {selectedListing.title}
                  </Text>
                  <Text style={styles.previewSub} numberOfLines={1}>
                    {selectedListing.remaining_quantity}{' '}
                    {selectedListing.quantity_unit} · {selectedListing.distance_km}{' '}
                    km · {selectedListing.pickup_address}
                  </Text>
                </View>
                <Pressable
                  onPress={() => setSelectedId(null)}
                  accessibilityLabel="Dismiss map preview"
                  hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}
                  style={styles.closeBtn}>
                  <X size={16} color={colors.textSecondary} />
                </Pressable>
              </View>

              <View style={styles.previewActions}>
                <Pressable
                  onPress={() =>
                    openDirectionsInMaps(
                      selectedListing.latitude,
                      selectedListing.longitude,
                      selectedListing.title,
                    )
                  }
                  style={styles.dirBtn}>
                  <Navigation size={14} color={colors.primaryGreen} />
                  <Text style={styles.dirBtnText}>Directions</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    navigation.navigate('FoodListingDetail', {
                      listingId: selectedListing.id,
                    })
                  }
                  style={styles.viewBtn}>
                  <Text style={styles.viewBtnText}>View & Reserve</Text>
                  <ChevronRight size={15} color={colors.white} />
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={item => String(item.id)}
          contentContainerStyle={styles.listContent}
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={5}
          removeClippedSubviews
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                refetch();
              }}
              tintColor={colors.primaryGreen}
            />
          }
          renderItem={({item}) => (
            <FoodCard
              listing={item}
              onPress={() =>
                navigation.navigate('FoodListingDetail', {listingId: item.id})
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState
              title="No nearby surplus found"
              description="Try expanding your search radius or clearing category filters."
              actionLabel="Expand to 25 km"
              onAction={() => setRadiusKm(25)}
            />
          }
        />
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  toggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    minHeight: 38,
    borderRadius: radius.full,
  },
  toggleText: {
    ...typography.label,
    color: colors.primaryGreen,
  },
  permBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.warningBg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  permText: {
    ...typography.caption,
    color: colors.warningText,
    flex: 1,
  },
  filtersWrap: {
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
  },
  filterRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  chipActive: {
    backgroundColor: colors.primaryGreen,
    borderColor: colors.primaryGreen,
  },
  chipText: {
    ...typography.caption,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.white,
  },
  padded: {
    padding: spacing.lg,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: 112,
  },
  mapWrap: {
    flex: 1,
    position: 'relative',
  },
  floatingCard: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    bottom: 96,
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.md,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  previewTextWrap: {flex: 1},
  previewTitle: {...typography.h3, fontSize: 16},
  previewSub: {...typography.caption, marginTop: 2},
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewActions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dirBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.lightGreen,
    paddingHorizontal: spacing.md + 2,
    minHeight: 42,
    borderRadius: radius.full,
  },
  dirBtnText: {
    ...typography.label,
    fontSize: 13,
    color: colors.primaryGreen,
  },
  viewBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    backgroundColor: colors.primaryGreen,
    minHeight: 42,
    borderRadius: radius.full,
  },
  viewBtnText: {
    ...typography.label,
    fontSize: 13,
    color: colors.white,
  },
});
