import React, {useCallback, useMemo, useState} from 'react';
import {
  FlatList,
  ListRenderItem,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {CompositeNavigationProp, useNavigation} from '@react-navigation/native';
import {BottomTabNavigationProp} from '@react-navigation/bottom-tabs';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import {
  Clock,
  Compass,
  ShieldCheck,
  Sparkles,
  Star,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react-native';

import {feedbackApi} from '../../../api/endpoints/feedback.api';
import {handoversApi} from '../../../api/endpoints/handovers.api';
import {listingsApi} from '../../../api/endpoints/listings.api';
import {reservationsApi} from '../../../api/endpoints/reservations.api';
import {ApiError} from '../../../api/interceptors';
import {HandoverCard} from '../../../components/cards/HandoverCard';
import {ReservationCard} from '../../../components/cards/ReservationCard';
import {
  AppInput,
  ConfirmationModal,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  useFeedbackDialog,
} from '../../../components/common';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {MainTabParamList} from '../../../navigation/MainTabNavigator';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';
import {FoodHandover, FoodListing, FoodReservation} from '../../../types/models';

type Nav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList>,
  NativeStackNavigationProp<AppStackParamList>
>;

type ActivityTab = 'reservations' | 'handovers';
type StatusFilter = 'all' | 'active' | 'done';

type ActivityListItem =
  | {kind: 'reservation'; data: FoodReservation}
  | {kind: 'handover'; data: FoodHandover};

const PRAISE_CHIPS = [
  'Fresh & hygienic',
  'Warm community welcome',
  'Smooth pickup',
];

const RATING_LABELS: Record<number, string> = {
  1: 'Needs care',
  2: 'Fair',
  3: 'Good',
  4: 'Very good',
  5: 'Wonderful share',
};

export const ActivityScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const queryClient = useQueryClient();
  const {showDialog} = useFeedbackDialog();

  const [tab, setTab] = useState<ActivityTab>('reservations');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [pendingActionId, setPendingActionId] = useState<number | null>(null);
  const [cancelTargetId, setCancelTargetId] = useState<number | null>(null);
  const [ratingHandoverId, setRatingHandoverId] = useState<number | null>(null);
  const [ratingStars, setRatingStars] = useState<number>(5);
  const [comments, setComments] = useState('');

  const resQuery = useQuery({
    queryKey: ['my-reservations'],
    queryFn: () => reservationsApi.getMyReservations(0, 30),
    staleTime: 30_000,
  });

  const hoQuery = useQuery({
    queryKey: ['my-handovers'],
    queryFn: () => handoversApi.getMyHandovers(0, 30),
    staleTime: 30_000,
  });

  const reservations = useMemo(() => resQuery.data ?? [], [resQuery.data]);
  const handovers = useMemo(() => hoQuery.data ?? [], [hoQuery.data]);

  const activeListingIds = useMemo(() => {
    const source =
      tab === 'reservations'
        ? reservations.map(r => r.food_listing_id)
        : handovers.map(h => h.food_listing_id);
    return Array.from(new Set(source)).slice(0, 20);
  }, [handovers, reservations, tab]);

  const listingQueries = useQueries({
    queries: activeListingIds.map(id => ({
      queryKey: ['food-listing-summary', id],
      queryFn: () => listingsApi.getById(id),
      staleTime: 5 * 60_000,
      retry: false,
    })),
  });

  const listingMap = useMemo(() => {
    const map: Record<number, FoodListing> = {};
    listingQueries.forEach(q => {
      if (q.data) {
        map[q.data.id] = q.data;
      }
    });
    return map;
  }, [listingQueries]);

  const cancelMutation = useMutation({
    mutationFn: (id: number) => {
      setPendingActionId(id);
      return reservationsApi.cancel(id);
    },
    onSuccess: () => {
      setCancelTargetId(null);
      queryClient.invalidateQueries({queryKey: ['my-reservations']});
      queryClient.invalidateQueries({queryKey: ['home-nearby']});
      queryClient.invalidateQueries({queryKey: ['nearby-listings']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'info',
        badgeLabel: 'Reservation Released',
        title: 'Pickup Cancelled',
        message: 'Your claimed portions have been released for neighbours.',
        confirmLabel: 'OK',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Cancel Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
    onSettled: () => setPendingActionId(null),
  });

  const verifyMutation = useMutation({
    mutationFn: (id: number) => {
      setPendingActionId(id);
      return handoversApi.verify(id, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['my-handovers']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Verified',
        title: 'Handover Verified!',
        message:
          'Collection is now in progress. Tap "Complete" once the food is picked up.',
        confirmLabel: 'Done',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Verification Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
    onSettled: () => setPendingActionId(null),
  });

  const completeMutation = useMutation({
    mutationFn: (id: number) => {
      setPendingActionId(id);
      return handoversApi.complete(id);
    },
    onSuccess: (_data, handoverId) => {
      queryClient.invalidateQueries({queryKey: ['my-handovers']});
      queryClient.invalidateQueries({queryKey: ['my-reservations']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Food Rescue Complete',
        title: 'Handover Completed!',
        message:
          'Thank you for preventing food waste in your community today.',
        confirmLabel: 'Leave Appreciation',
        onConfirm: () => setRatingHandoverId(handoverId),
        secondaryLabel: 'Done',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Completion Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
    onSettled: () => setPendingActionId(null),
  });

  const feedbackMutation = useMutation({
    mutationFn: ({id, rating, notes}: {id: number; rating: number; notes?: string}) =>
      feedbackApi.create({handover_id: id, rating, comments: notes}),
    onSuccess: () => {
      setRatingHandoverId(null);
      setRatingStars(5);
      setComments('');
      showDialog({
        tone: 'success',
        badgeLabel: 'Community Feedback',
        title: 'Thank You!',
        message: 'Your community feedback and rating have been recorded.',
        confirmLabel: 'Done',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Feedback Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const activePickupCount = useMemo(
    () =>
      reservations.filter(
        r => r.status === 'PENDING' || r.status === 'CONFIRMED',
      ).length,
    [reservations],
  );

  const rescuedServings = useMemo(
    () =>
      reservations
        .filter(r => r.status !== 'CANCELLED' && r.status !== 'REJECTED')
        .reduce((sum, r) => sum + r.quantity, 0),
    [reservations],
  );

  const completedHandoversCount = useMemo(
    () => handovers.filter(h => h.status === 'COMPLETED').length,
    [handovers],
  );

  const visibleItems: ActivityListItem[] = useMemo(() => {
    if (tab === 'reservations') {
      return reservations
        .filter(r => {
          if (statusFilter === 'active') {
            return r.status === 'PENDING' || r.status === 'CONFIRMED';
          }
          if (statusFilter === 'done') {
            return r.status === 'COLLECTED' || r.status === 'CANCELLED' || r.status === 'REJECTED' || r.status === 'EXPIRED';
          }
          return true;
        })
        .map(data => ({kind: 'reservation', data}));
    }

    return handovers
      .filter(h => {
        if (statusFilter === 'active') {
          return h.status === 'PENDING' || h.status === 'IN_PROGRESS';
        }
        if (statusFilter === 'done') {
          return h.status === 'COMPLETED' || h.status === 'FAILED' || h.status === 'CANCELLED';
        }
        return true;
      })
      .map(data => ({kind: 'handover', data}));
  }, [handovers, reservations, statusFilter, tab]);

  const handleOpenListing = useCallback(
    (listingId: number) => {
      navigation.navigate('FoodListingDetail', {listingId});
    },
    [navigation],
  );

  const handleVerify = useCallback(
    (id: number) => verifyMutation.mutate(id),
    [verifyMutation],
  );

  const handleComplete = useCallback(
    (id: number) => completeMutation.mutate(id),
    [completeMutation],
  );

  const handleOpenRating = useCallback((id: number) => {
    setRatingStars(5);
    setComments('');
    setRatingHandoverId(id);
  }, []);

  const renderItem: ListRenderItem<ActivityListItem> = useCallback(
    ({item}) => {
      const listing = listingMap[item.data.food_listing_id];
      if (item.kind === 'reservation') {
        const res = item.data;
        const canCancel = res.status === 'PENDING' || res.status === 'CONFIRMED';
        return (
          <ReservationCard
            reservation={res}
            listingTitle={listing?.title}
            pickupAddress={listing?.pickup_address}
            onPress={() => handleOpenListing(res.food_listing_id)}
            footerSlot={
              canCancel ? (
                <Pressable
                  onPress={() => setCancelTargetId(res.id)}
                  accessibilityRole="button"
                  accessibilityLabel="Cancel reservation"
                  android_ripple={{color: colors.dangerBg}}
                  style={styles.cancelPill}>
                  <XCircle size={15} color={colors.danger} />
                  <Text style={styles.cancelPillText}>Release</Text>
                </Pressable>
              ) : undefined
            }
          />
        );
      }

      const ho = item.data;
      return (
        <HandoverCard
          handover={ho}
          listingTitle={listing?.title}
          pickupAddress={listing?.pickup_address}
          actionLoading={pendingActionId === ho.id}
          onPress={() => handleOpenListing(ho.food_listing_id)}
          onVerify={handleVerify}
          onComplete={handleComplete}
          onRate={handleOpenRating}
        />
      );
    },
    [
      handleComplete,
      handleOpenListing,
      handleOpenRating,
      handleVerify,
      listingMap,
      pendingActionId,
    ],
  );

  const activeQuery = tab === 'reservations' ? resQuery : hoQuery;

  const listHeader = useMemo(
    () => (
      <View style={styles.listHeader}>
        <View style={[styles.impactCard, shadows.elevated]}>
          <View style={styles.impactHeader}>
            <Text style={styles.impactKicker}>COMMUNITY IMPACT</Text>
            <View style={styles.impactBadge}>
              <Sparkles size={12} color={colors.warning} />
              <Text style={styles.impactBadgeText}>Zero Waste</Text>
            </View>
          </View>
          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <View style={styles.statIconWrap}>
                <Clock size={15} color={colors.lightGreen} />
              </View>
              <Text style={styles.statValue}>{activePickupCount}</Text>
              <Text style={styles.statLabel}>Active Pickups</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <View style={styles.statIconWrap}>
                <UtensilsCrossed size={15} color={colors.warning} />
              </View>
              <Text style={styles.statValue}>{rescuedServings}</Text>
              <Text style={styles.statLabel}>Servings Claimed</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <View style={styles.statIconWrap}>
                <ShieldCheck size={15} color={colors.secondaryGreen} />
              </View>
              <Text style={styles.statValue}>{completedHandoversCount}</Text>
              <Text style={styles.statLabel}>Handovers</Text>
            </View>
          </View>
        </View>

        <View style={styles.segmentTrack} accessibilityRole="tablist">
          <Pressable
            onPress={() => setTab('reservations')}
            accessibilityRole="tab"
            accessibilityState={{selected: tab === 'reservations'}}
            style={[
              styles.segment,
              tab === 'reservations' && styles.segmentActive,
            ]}>
            <Text
              style={[
                styles.segmentText,
                tab === 'reservations' && styles.segmentTextActive,
              ]}>
              Pickups ({reservations.length})
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setTab('handovers')}
            accessibilityRole="tab"
            accessibilityState={{selected: tab === 'handovers'}}
            style={[styles.segment, tab === 'handovers' && styles.segmentActive]}>
            <Text
              style={[
                styles.segmentText,
                tab === 'handovers' && styles.segmentTextActive,
              ]}>
              Handovers ({handovers.length})
            </Text>
          </Pressable>
        </View>

        <View style={styles.filterRow}>
          {(
            [
              {id: 'all', label: 'All'},
              {id: 'active', label: 'In Progress'},
              {id: 'done', label: 'Completed'},
            ] as const
          ).map(chip => {
            const selected = statusFilter === chip.id;
            return (
              <Pressable
                key={chip.id}
                onPress={() => setStatusFilter(chip.id)}
                accessibilityRole="button"
                accessibilityState={{selected}}
                style={[styles.filterChip, selected && styles.filterChipActive]}>
                <Text
                  style={[
                    styles.filterChipText,
                    selected && styles.filterChipTextActive,
                  ]}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    ),
    [
      activePickupCount,
      completedHandoversCount,
      handovers.length,
      rescuedServings,
      reservations.length,
      statusFilter,
      tab,
    ],
  );

  const listEmpty = useMemo(() => {
    if (activeQuery.isLoading) {
      return (
        <View style={styles.skeletonGroup}>
          <LoadingSkeleton height={138} />
          <LoadingSkeleton height={138} />
        </View>
      );
    }
    if (activeQuery.error) {
      return (
        <ErrorState
          message={(activeQuery.error as unknown as ApiError).message}
          onRetry={() => activeQuery.refetch()}
        />
      );
    }
    if (statusFilter !== 'all') {
      return (
        <EmptyState
          title="No matching records"
          description="Try switching to All to inspect every community pickup or handover."
          actionLabel="Show All"
          onAction={() => setStatusFilter('all')}
        />
      );
    }
    return tab === 'reservations' ? (
      <EmptyState
        title="No pickups yet"
        description="Browse neighbourhood surplus shares to claim fresh meals or produce."
        actionLabel="Browse Surplus"
        onAction={() => navigation.navigate('Explore')}
      />
    ) : (
      <EmptyState
        title="No handovers yet"
        description="Once a food pickup is confirmed, safety verification appears here."
      />
    );
  }, [activeQuery, navigation, statusFilter, tab]);

  const listFooter = useMemo(
    () => (
      <Pressable
        onPress={() => navigation.navigate('Explore')}
        accessibilityRole="button"
        android_ripple={{color: colors.mintTint}}
        style={[styles.ctaBanner, shadows.card]}>
        <View style={styles.ctaIcon}>
          <Compass size={20} color={colors.primaryGreen} />
        </View>
        <View style={styles.ctaTextWrap}>
          <Text style={styles.ctaTitle}>Discover Nearby Surplus</Text>
          <Text style={styles.ctaSub}>
            Open the community rescue map to help redistribute extra meals
          </Text>
        </View>
      </Pressable>
    ),
    [navigation],
  );

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.topBar}>
        <View style={styles.topBarText}>
          <Text style={styles.pageTitle}>My Activity</Text>
          <Text style={styles.pageSub}>
            Community pickups & verified handovers
          </Text>
        </View>
        <Pressable
          onPress={() => navigation.navigate('Explore')}
          accessibilityRole="button"
          style={styles.explorePill}>
          <Compass size={15} color={colors.primaryGreen} />
          <Text style={styles.explorePillText}>Find Food</Text>
        </Pressable>
      </View>

      <FlatList
        data={visibleItems}
        keyExtractor={item => `${item.kind}-${item.data.id}`}
        renderItem={renderItem}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews
        refreshControl={
          <RefreshControl
            refreshing={resQuery.isRefetching || hoQuery.isRefetching}
            onRefresh={() => {
              resQuery.refetch();
              hoQuery.refetch();
            }}
            tintColor={colors.primaryGreen}
          />
        }
      />

      <ConfirmationModal
        visible={cancelTargetId !== null}
        title="Release Reservation?"
        message="This will return the reserved servings so another neighbour or NGO can claim them."
        confirmLabel="Release Share"
        cancelLabel="Keep Pickup"
        loading={cancelMutation.isPending}
        onCancel={() => setCancelTargetId(null)}
        onConfirm={() => {
          if (cancelTargetId !== null) {
            cancelMutation.mutate(cancelTargetId);
          }
        }}
      />

      <Modal
        transparent
        visible={ratingHandoverId !== null}
        animationType="fade"
        onRequestClose={() => setRatingHandoverId(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, shadows.elevated]}>
            <Text style={styles.modalTitle}>Rate This Community Handover</Text>
            <Text style={styles.modalSub}>
              {RATING_LABELS[ratingStars]} · {ratingStars}/5
            </Text>

            <View style={styles.starsRow}>
              {[1, 2, 3, 4, 5].map(star => {
                const active = star <= ratingStars;
                return (
                  <Pressable
                    key={star}
                    onPress={() => setRatingStars(star)}
                    accessibilityRole="button"
                    accessibilityLabel={`${star} star${star > 1 ? 's' : ''}`}
                    style={[
                      styles.starBtn,
                      active && styles.starBtnActive,
                    ]}>
                    <Star
                      size={22}
                      color={active ? colors.warning : colors.border}
                      fill={active ? colors.warning : 'transparent'}
                    />
                  </Pressable>
                );
              })}
            </View>

            <View style={styles.praiseRow}>
              {PRAISE_CHIPS.map(chip => {
                const selected = comments.includes(chip);
                return (
                  <Pressable
                    key={chip}
                    onPress={() =>
                      setComments(prev =>
                        prev.includes(chip)
                          ? prev
                          : prev
                          ? `${prev}, ${chip}`
                          : chip,
                      )
                    }
                    style={[
                      styles.praiseChip,
                      selected && styles.praiseChipActive,
                    ]}>
                    <Text
                      style={[
                        styles.praiseText,
                        selected && styles.praiseTextActive,
                      ]}>
                      {chip}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <AppInput
              label="Thank-you note (optional)"
              placeholder="Warm hospitality and well-packed food!"
              value={comments}
              onChangeText={setComments}
            />

            <View style={styles.row}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setRatingHandoverId(null)}
                style={styles.half}
              />
              <PrimaryButton
                title="Submit"
                loading={feedbackMutation.isPending}
                onPress={() => {
                  if (ratingHandoverId !== null) {
                    feedbackMutation.mutate({
                      id: ratingHandoverId,
                      rating: ratingStars,
                      notes: comments.trim() || undefined,
                    });
                  }
                }}
                style={styles.half}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  topBarText: {flex: 1},
  pageTitle: {...typography.h2},
  pageSub: {...typography.caption, marginTop: 2},
  explorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.lightGreen,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    minHeight: 40,
  },
  explorePillText: {
    ...typography.label,
    fontSize: 12,
    color: colors.primaryGreen,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: 120,
  },
  listHeader: {
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  impactCard: {
    backgroundColor: colors.botanicalDark,
    borderRadius: radius.xl,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: 'rgba(112, 183, 126, 0.25)',
    gap: spacing.md,
  },
  impactHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  impactKicker: {
    ...typography.caption,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    color: colors.secondaryGreen,
  },
  impactBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 3,
    borderRadius: radius.full,
  },
  impactBadgeText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.white,
    fontWeight: '600',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  statIconWrap: {
    width: 28,
    height: 28,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.10)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statDivider: {
    width: 1,
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  statValue: {
    ...typography.h2,
    color: colors.white,
  },
  statLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.lightGreen,
    textAlign: 'center',
  },
  segmentTrack: {
    flexDirection: 'row',
    backgroundColor: colors.creamSurface,
    borderRadius: radius.full,
    padding: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segment: {
    flex: 1,
    minHeight: 42,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentActive: {
    backgroundColor: colors.surface,
    ...shadows.card,
  },
  segmentText: {...typography.label, color: colors.textSecondary},
  segmentTextActive: {color: colors.primaryGreen},
  filterRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterChip: {
    paddingHorizontal: spacing.md + 2,
    minHeight: 36,
    borderRadius: radius.full,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.primaryGreen,
    borderColor: colors.primaryGreen,
  },
  filterChipText: {
    ...typography.label,
    fontSize: 12,
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.white,
  },
  skeletonGroup: {
    gap: spacing.md,
  },
  cancelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.dangerBg,
    paddingHorizontal: spacing.md,
    minHeight: 38,
    borderRadius: radius.full,
  },
  cancelPillText: {
    ...typography.label,
    fontSize: 12,
    color: colors.danger,
  },
  ctaBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.lightGreen,
    borderRadius: radius.lg + 2,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.mintTint,
    marginTop: spacing.xs,
    gap: spacing.md,
  },
  ctaIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaTextWrap: {flex: 1},
  ctaTitle: {...typography.bodyMedium, color: colors.deepGreen},
  ctaSub: {...typography.caption, color: colors.primaryGreen},
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.sm,
  },
  modalTitle: {...typography.h3},
  modalSub: {
    ...typography.label,
    color: colors.primaryGreen,
  },
  starsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: spacing.xs,
  },
  starBtn: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  starBtnActive: {
    backgroundColor: colors.warningBg,
    borderColor: colors.warning,
  },
  praiseRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
    marginBottom: spacing.xs,
  },
  praiseChip: {
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  praiseChipActive: {
    backgroundColor: colors.lightGreen,
    borderColor: colors.primaryGreen,
  },
  praiseText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  praiseTextActive: {
    color: colors.deepGreen,
  },
  row: {flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs},
  half: {flex: 1},
});
