import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  ListRenderItem,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CompositeNavigationProp, useNavigation } from '@react-navigation/native';
import { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import {
  Apple,
  Bell,
  Building2,
  ChevronDown,
  Compass,
  HeartHandshake,
  MapPin,
  PackageCheck,
  Search,
  ShieldCheck,
  ShoppingBasket,
  Sparkles,
  Sprout,
  Truck,
  UtensilsCrossed,
  Wheat,
} from 'lucide-react-native';

import { listingsApi } from '../../../api/endpoints/listings.api';
import { notificationsApi } from '../../../api/endpoints/notifications.api';
import { ApiError } from '../../../api/interceptors';
import { FoodCard } from '../../../components/cards/FoodCard';
import {
  BannerCarousel,
  BannerSlide,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
} from '../../../components/common';
import { useCurrentLocation } from '../../../hooks/useCurrentLocation';
import { AppStackParamList } from '../../../navigation/AppNavigator';
import { MainTabParamList } from '../../../navigation/MainTabNavigator';
import { useAuthStore } from '../../../store/authStore';
import { colors, radius, spacing, typography } from '../../../theme/tokens';
import { FoodCategory, NearbyFoodListing } from '../../../types/models';

type Nav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList>,
  NativeStackNavigationProp<AppStackParamList>
>;

interface SurplusCategoryTile {
  label: string;
  value?: FoodCategory;
  icon: typeof Sparkles;
  bg: string;
  tint: string;
}

const SURPLUS_CATEGORIES: SurplusCategoryTile[] = [
  {
    label: 'All\nSurplus',
    value: undefined,
    icon: Sparkles,
    bg: colors.lightGreen,
    tint: colors.primaryGreen,
  },
  {
    label: 'Cooked\nMeals',
    value: 'COOKED_MEALS',
    icon: UtensilsCrossed,
    bg: '#E4F2E8',
    tint: colors.deepGreen,
  },
  {
    label: 'Fresh\nFruits',
    value: 'FRUITS',
    icon: Apple,
    bg: colors.terracottaBg,
    tint: colors.terracotta,
  },
  {
    label: 'Garden\nProduce',
    value: 'VEGETABLES',
    icon: Sprout,
    bg: '#E6F4EA',
    tint: colors.success,
  },
  {
    label: 'Bread &\nBakes',
    value: 'BAKERY',
    icon: Wheat,
    bg: colors.warningBg,
    tint: colors.warningText,
  },
  {
    label: 'Dry\nRations',
    value: 'GROCERIES',
    icon: ShoppingBasket,
    bg: '#E4F0F5',
    tint: '#1E5F74',
  },
  {
    label: 'Packed\nFood',
    value: 'PACKAGED_FOOD',
    icon: PackageCheck,
    bg: colors.creamSurface,
    tint: colors.deepGreen,
  },
];

export const HomeScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const { user, hasCapability } = useAuthStore();
  const {
    coords,
    source,
    hasGpsFix,
    permissionDenied,
    loading: gpsLoading,
    refreshLocation,
    openLocationPicker,
    landmark,
    placeName,
    cityName,
    stateName,
  } = useCurrentLocation();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<FoodCategory | undefined>(
    undefined,
  );
  const [vegOnly, setVegOnly] = useState(false);
  const [safetyOnly, setSafetyOnly] = useState(false);

  const initials = (user?.full_name ?? 'A')
    .split(' ')
    .map(p => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const nearbyQuery = useQuery({
    queryKey: [
      'home-nearby',
      coords.latitude.toFixed(3),
      coords.longitude.toFixed(3),
      selectedCategory ?? 'ALL',
      vegOnly,
    ],
    queryFn: () =>
      listingsApi.discoverNearby({
        latitude: coords.latitude,
        longitude: coords.longitude,
        radius_km: 15,
        category: selectedCategory,
        is_vegetarian: vegOnly ? true : undefined,
        page: 1,
        page_size: 20,
      }),
    staleTime: 30_000,
  });

  const unreadQuery = useQuery({
    queryKey: ['unread-notifications'],
    queryFn: () => notificationsApi.getUnreadCount(),
    staleTime: 10_000,
  });

  const filteredListings = useMemo(() => {
    const raw = nearbyQuery.data?.items ?? [];
    return raw.filter(item => {
      if (safetyOnly && !item.food_safety_verified) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.pickup_address.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [nearbyQuery.data?.items, safetyOnly, searchQuery]);

  const canDonate = hasCapability('CAN_DONATE');

  const banners: BannerSlide[] = useMemo(
    () => [
      {
        id: 'nearby-rescue',
        badge: 'COMMUNITY CARE',
        title: 'Share Surplus, Nourish Neighbours',
        subtitle:
          'Rescue fresh untouched meals from homes, hostels & community kitchens.',
        ctaLabel: 'Rescue Map',
        backgroundColor: colors.primaryGreen,
        accentColor: colors.deepGreen,
        image: require('../../../assets/images/banner_nearby.jpg'),
        icon: <Compass size={19} color={colors.white} />,
        onPress: () => navigation.navigate('Explore'),
      },
      {
        id: 'share-food',
        badge: 'ZERO WASTE',
        title: 'Have Extra Food Today?',
        subtitle:
          'Share safe surplus in under a minute with families & local NGO teams.',
        ctaLabel: canDonate ? 'Share Surplus' : 'My Pickups',
        backgroundColor: '#1E5F74',
        accentColor: '#133B5C',
        image: require('../../../assets/images/banner_share.jpg'),
        icon: <HeartHandshake size={19} color={colors.white} />,
        onPress: () =>
          navigation.navigate(canDonate ? 'Donate' : 'Activity'),
      },
      {
        id: 'safe-handover',
        badge: 'SAFETY FIRST',
        title: 'Trusted Civic Handovers',
        subtitle:
          'Every food sharing pickup is hygiene-checked and tracked end-to-end.',
        ctaLabel: 'View Activity',
        backgroundColor: '#9A6210',
        accentColor: '#734809',
        image: require('../../../assets/images/banner_handover.jpg'),
        icon: <ShieldCheck size={19} color={colors.white} />,
        onPress: () => navigation.navigate('Activity'),
      },
    ],
    [canDonate, navigation],
  );

  const unreadCount = unreadQuery.data?.unread_count ?? 0;

  const renderListingItem: ListRenderItem<NearbyFoodListing> = useCallback(
    ({ item }) => (
      <FoodCard
        listing={item}
        onPress={() =>
          navigation.navigate('FoodListingDetail', { listingId: item.id })
        }
      />
    ),
    [navigation],
  );

  const listHeader = useMemo(
    () => (
      <View style={styles.headerSections}>
        <BannerCarousel slides={banners} />

        <View>
          <Text style={styles.sectionTitle}>Community Surplus Categories</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.catScroll}>
            {SURPLUS_CATEGORIES.map(cat => {
              const active = selectedCategory === cat.value;
              const Icon = cat.icon;
              return (
                <Pressable
                  key={cat.label}
                  onPress={() => setSelectedCategory(cat.value)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={cat.label.replace('\n', ' ')}
                  style={({ pressed }) => [
                    styles.catItem,
                    pressed && styles.pressed,
                  ]}>
                  <View
                    style={[
                      styles.catTile,
                      { backgroundColor: cat.bg },
                      active && styles.catTileActive,
                    ]}>
                    <Icon size={24} color={cat.tint} />
                  </View>
                  <Text
                    style={[styles.catLabel, active && styles.catLabelActive]}>
                    {cat.label}
                  </Text>
                  {active ? <View style={styles.catActiveBar} /> : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterPillsRow}>
          <Pressable
            onPress={() => setSafetyOnly(s => !s)}
            accessibilityRole="switch"
            accessibilityState={{ checked: safetyOnly }}
            style={[styles.filterPill, safetyOnly && styles.filterPillActive]}>
            <ShieldCheck
              size={14}
              color={safetyOnly ? colors.white : colors.primaryGreen}
            />
            <Text
              style={[
                styles.filterPillText,
                safetyOnly && styles.filterPillTextActive,
              ]}>
              Safety Verified
            </Text>
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('Explore')}
            accessibilityRole="button"
            style={styles.filterPill}>
            <Compass size={14} color={colors.primaryGreen} />
            <Text style={styles.filterPillText}>Rescue Map</Text>
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('NgoPortal')}
            accessibilityRole="button"
            style={styles.filterPill}>
            <Building2 size={14} color={colors.primaryGreen} />
            <Text style={styles.filterPillText}>NGO Partners</Text>
          </Pressable>

          <Pressable
            onPress={() => navigation.navigate('VolunteerPortal')}
            accessibilityRole="button"
            style={styles.filterPill}>
            <Truck size={14} color={colors.primaryGreen} />
            <Text style={styles.filterPillText}>Volunteers</Text>
          </Pressable>
        </ScrollView>

        <View style={styles.feedHeader}>
          <Text style={styles.sectionTitle}>
            Surplus Near You ({filteredListings.length})
          </Text>
          <Pressable
            onPress={() => navigation.navigate('Explore')}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <Text style={styles.seeAll}>See map →</Text>
          </Pressable>
        </View>
      </View>
    ),
    [banners, filteredListings.length, navigation, safetyOnly, selectedCategory],
  );

  const listEmpty = useMemo(() => {
    if (nearbyQuery.isLoading) {
      return (
        <View style={styles.skeletonGroup}>
          <LoadingSkeleton height={220} />
          <LoadingSkeleton height={220} />
        </View>
      );
    }
    if (nearbyQuery.error) {
      return (
        <ErrorState
          message={(nearbyQuery.error as unknown as ApiError).message}
          onRetry={() => nearbyQuery.refetch()}
        />
      );
    }
    return (
      <EmptyState
        title="No active surplus shares nearby"
        description="Try resetting filters or check the community rescue map for wider coverage."
        actionLabel="Reset Filters"
        onAction={() => {
          setSelectedCategory(undefined);
          setVegOnly(false);
          setSafetyOnly(false);
          setSearchQuery('');
        }}
      />
    );
  }, [nearbyQuery]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.stickyHeader}>
        <View style={styles.topLocationRow}>
          <Pressable
            onPress={() => {
              if (source !== 'manual') {
                refreshLocation();
              }
              openLocationPicker();
            }}
            accessibilityRole="button"
            accessibilityLabel="Present location and nearby area"
            style={styles.locationLeft}>
            <View style={styles.pinCircle}>
              <MapPin size={18} color={colors.white} />
            </View>
            <View style={styles.locationTextWrap}>
              <View style={styles.cityRow}>
                <Text style={styles.cityTitle} numberOfLines={1}>
                  {gpsLoading && !placeName && !landmark
                    ? 'Locating device...'
                    : placeName
                      ? placeName
                      : landmark
                        ? `Near ${landmark}`
                        : hasGpsFix
                          ? `${coords.latitude.toFixed(3)}, ${coords.longitude.toFixed(3)}`
                          : permissionDenied
                            ? 'Enable Location'
                            : 'Set Location'}
                </Text>
                <ChevronDown size={16} color={colors.textPrimary} />
              </View>
              <Text style={styles.citySub} numberOfLines={1}>
                {permissionDenied
                  ? 'Tap to allow GPS, search, or pin location'
                  : landmark
                    ? `Near ${landmark} · ${source === 'manual' ? 'Pinned' : 'GPS'}`
                    : hasGpsFix && cityName
                      ? `${source === 'manual' ? 'Pinned' : 'Device GPS'} · ${cityName}${stateName ? `, ${stateName}` : ''}`
                      : 'Tap to detect GPS, search, or pin on map'}
              </Text>
            </View>
          </Pressable>

          <View style={styles.topActions}>
            <Pressable
              onPress={() => navigation.navigate('Notifications')}
              accessibilityRole="button"
              accessibilityLabel="Notifications"
              style={styles.bellBtn}
              hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}>
              <Bell size={20} color={colors.textPrimary} />
              {unreadCount > 0 ? <View style={styles.bellBadge} /> : null}
            </Pressable>
            <Pressable
              onPress={() => navigation.navigate('Profile')}
              accessibilityRole="button"
              accessibilityLabel="Open profile"
              style={styles.avatarBtn}>
              <Text style={styles.avatarText}>{initials}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Search size={18} color={colors.primaryGreen} />
            <TextInput
              placeholder="Search surplus meals, produce, rations..."
              placeholderTextColor={colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              style={styles.searchInput}
            />
          </View>
          <Pressable
            onPress={() => setVegOnly(v => !v)}
            accessibilityRole="switch"
            accessibilityState={{ checked: vegOnly }}
            accessibilityLabel="Vegetarian surplus only"
            style={[styles.vegToggle, vegOnly && styles.vegToggleActive]}>
            <View
              style={[
                styles.fssaiBox,
                { borderColor: vegOnly ? colors.white : colors.primaryGreen },
              ]}>
              <View
                style={[
                  styles.fssaiDot,
                  { backgroundColor: vegOnly ? colors.white : colors.primaryGreen },
                ]}
              />
            </View>
            <Text style={[styles.vegText, vegOnly && styles.vegTextActive]}>
              VEG
            </Text>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={filteredListings}
        keyExtractor={item => String(item.id)}
        renderItem={renderListingItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={5}
        removeClippedSubviews
        refreshControl={
          <RefreshControl
            refreshing={nearbyQuery.isRefetching}
            onRefresh={() => {
              nearbyQuery.refetch();
              unreadQuery.refetch();
            }}
            tintColor={colors.primaryGreen}
          />
        }
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  stickyHeader: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  topLocationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  locationLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
    flex: 1,
    minHeight: 44,
  },
  pinCircle: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.primaryGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  locationTextWrap: { flex: 1 },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  cityTitle: { ...typography.h3 },
  citySub: { ...typography.caption },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  bellBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: 10,
    right: 11,
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.danger,
  },
  avatarBtn: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.botanicalDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.label,
    color: colors.white,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radius.md + 2,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    height: 46,
  },
  searchInput: {
    flex: 1,
    ...typography.body,
    paddingVertical: 0,
  },
  vegToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.primaryGreen,
    borderRadius: radius.md + 2,
    paddingHorizontal: spacing.md,
    height: 46,
  },
  vegToggleActive: {
    backgroundColor: colors.primaryGreen,
  },
  fssaiBox: {
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fssaiDot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
  },
  vegText: {
    ...typography.label,
    fontSize: 12,
    color: colors.primaryGreen,
  },
  vegTextActive: {
    color: colors.white,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: 112,
  },
  headerSections: {
    gap: spacing.xl,
    marginBottom: spacing.xs,
  },
  sectionTitle: {
    ...typography.h3,
    marginBottom: spacing.md,
  },
  catScroll: {
    gap: spacing.md,
    paddingRight: spacing.md,
  },
  catItem: {
    alignItems: 'center',
    width: 74,
  },
  pressed: {
    opacity: 0.85,
  },
  catTile: {
    width: 58,
    height: 58,
    borderRadius: radius.lg + 2,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.xs + 2,
  },
  catTileActive: {
    borderColor: colors.primaryGreen,
    borderWidth: 2,
  },
  catLabel: {
    ...typography.caption,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textPrimary,
    textAlign: 'center',
  },
  catLabelActive: {
    color: colors.deepGreen,
    fontWeight: '700',
  },
  catActiveBar: {
    width: 18,
    height: 3,
    borderRadius: radius.full,
    backgroundColor: colors.primaryGreen,
    marginTop: 4,
  },
  filterPillsRow: {
    gap: spacing.sm,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md + 2,
    minHeight: 40,
  },
  filterPillActive: {
    backgroundColor: colors.primaryGreen,
    borderColor: colors.primaryGreen,
  },
  filterPillText: {
    ...typography.label,
    fontSize: 12,
    color: colors.textPrimary,
  },
  filterPillTextActive: {
    color: colors.white,
  },
  feedHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  seeAll: {
    ...typography.label,
    color: colors.primaryGreen,
    marginBottom: spacing.md,
  },
  skeletonGroup: {
    gap: spacing.md,
  },
});
