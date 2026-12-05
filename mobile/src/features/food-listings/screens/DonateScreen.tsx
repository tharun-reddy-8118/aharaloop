import React, {useState} from 'react';
import {
  Modal,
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
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {Plus} from 'lucide-react-native';

import {donationsApi} from '../../../api/endpoints/donations.api';
import {handoversApi} from '../../../api/endpoints/handovers.api';
import {listingsApi} from '../../../api/endpoints/listings.api';
import {reservationsApi} from '../../../api/endpoints/reservations.api';
import {ApiError} from '../../../api/interceptors';
import {FoodCard} from '../../../components/cards/FoodCard';
import {ReservationCard} from '../../../components/cards/ReservationCard';
import {
  AppHeader,
  AppInput,
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  useFeedbackDialog,
} from '../../../components/common';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';

type Nav = NativeStackNavigationProp<AppStackParamList>;

export const DonateScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const queryClient = useQueryClient();
  const {showDialog} = useFeedbackDialog();
  const [tab, setTab] = useState<'reservations' | 'donations' | 'listings'>(
    'reservations',
  );
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const myListingsQuery = useQuery({
    queryKey: ['my-listings'],
    queryFn: () => listingsApi.getMyListings(0, 30),
  });

  const donorResQuery = useQuery({
    queryKey: ['donor-reservations'],
    queryFn: () => reservationsApi.getDonorReservations(undefined, 0, 30),
  });

  const confirmMutation = useMutation({
    mutationFn: (id: number) => reservationsApi.confirm(id),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['donor-reservations']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Pickup Approved',
        title: 'Reservation Confirmed!',
        message:
          'The recipient can now proceed for pickup. Tap "Initiate Handover" when ready.',
        confirmLabel: 'Done',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Confirmation Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const rejectMutation = useMutation({
    mutationFn: ({id, reason}: {id: number; reason: string}) =>
      reservationsApi.reject(id, reason),
    onSuccess: () => {
      setRejectTargetId(null);
      setRejectReason('');
      queryClient.invalidateQueries({queryKey: ['donor-reservations']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      queryClient.invalidateQueries({queryKey: ['my-listings']});
      showDialog({
        tone: 'info',
        badgeLabel: 'Request Updated',
        title: 'Reservation Released',
        message: 'Reservation declined and food quantity is back on the feed.',
        confirmLabel: 'OK',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Action Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const initiateHandoverMutation = useMutation({
    mutationFn: (reservationId: number) =>
      handoversApi.initiate({reservation_id: reservationId, handover_type: 'DIRECT'}),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['my-handovers']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'Handover Created',
        title: 'Handover Initiated!',
        message:
          'Verify and complete this collection in your Activity tab when handing over the food.',
        confirmLabel: 'Open Activity',
        onConfirm: () => navigation.navigate('Activity' as never),
        secondaryLabel: 'Stay Here',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Handover Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const cancelListingMutation = useMutation({
    mutationFn: (listingId: number) => listingsApi.cancel(listingId),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['my-listings']});
      queryClient.invalidateQueries({queryKey: ['home-nearby']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'info',
        badgeLabel: 'Listing Closed',
        title: 'Food Share Cancelled',
        message: 'Your surplus listing has been removed from public discovery.',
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
  });

  const donationsQuery = useQuery({
    queryKey: ['donor-donations'],
    queryFn: () => donationsApi.list(0, 30),
    staleTime: 30_000,
  });

  const acceptDonationMutation = useMutation({
    mutationFn: (donationId: number) => donationsApi.accept(donationId),
    onSuccess: accepted => {
      queryClient.invalidateQueries({queryKey: ['donor-donations']});
      queryClient.invalidateQueries({queryKey: ['ngo-donations']});
      queryClient.invalidateQueries({queryKey: ['my-listings']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'NGO Request Accepted',
        title: 'Donation Approved!',
        message: `Approved ${accepted.quantity} portions for NGO bulk collection. Initiate handover when ready.`,
        confirmLabel: 'Done',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Accept Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const initiateNgoHandoverMutation = useMutation({
    mutationFn: (don: {id: number; requested_by_id: number}) =>
      handoversApi.initiate({
        donation_id: don.id,
        collector_id: don.requested_by_id,
        handover_type: 'NGO_COLLECTION',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: ['my-handovers']});
      queryClient.invalidateQueries({queryKey: ['donor-donations']});
      queryClient.invalidateQueries({queryKey: ['ngo-donations']});
      queryClient.invalidateQueries({queryKey: ['notifications']});
      queryClient.invalidateQueries({queryKey: ['unread-notifications']});
      showDialog({
        tone: 'success',
        badgeLabel: 'NGO Handover Active',
        title: 'Collection Started!',
        message:
          'NGO handover has been initiated. Verify and complete it from Activity once collected.',
        confirmLabel: 'Open Activity',
        onConfirm: () => navigation.navigate('MainTabs', {screen: 'Activity'}),
        secondaryLabel: 'Stay Here',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Handover Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const listings = myListingsQuery.data ?? [];
  const reservations = donorResQuery.data?.items ?? [];
  const incomingDonations = (donationsQuery.data ?? []).filter(d =>
    listings.some(l => l.id === d.food_listing_id),
  );
  const pendingCount = reservations.filter(r => r.status === 'PENDING').length;
  const pendingDonationCount = incomingDonations.filter(
    d => d.status === 'PENDING',
  ).length;

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader
        variant="hero"
        title="Donor Console"
        subtitle={`${listings.length} listings · ${pendingCount + pendingDonationCount} pending`}
        rightSlot={
          <Pressable
            onPress={() => navigation.navigate('CreateListing')}
            style={styles.addBtn}>
            <Plus size={18} color={colors.primaryGreen} />
            <Text style={styles.addBtnText}>New</Text>
          </Pressable>
        }
      />

      <View style={styles.segmentRow}>
        <Pressable
          onPress={() => setTab('reservations')}
          style={[styles.segment, tab === 'reservations' && styles.segmentActive]}>
          <Text
            style={[
              styles.segmentText,
              tab === 'reservations' && styles.segmentTextActive,
            ]}>
            Pickups ({reservations.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('donations')}
          style={[styles.segment, tab === 'donations' && styles.segmentActive]}>
          <Text
            style={[
              styles.segmentText,
              tab === 'donations' && styles.segmentTextActive,
            ]}>
            NGOs ({incomingDonations.length})
          </Text>
        </Pressable>
        <Pressable
          onPress={() => setTab('listings')}
          style={[styles.segment, tab === 'listings' && styles.segmentActive]}>
          <Text
            style={[
              styles.segmentText,
              tab === 'listings' && styles.segmentTextActive,
            ]}>
            Listings ({listings.length})
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={
              myListingsQuery.isRefetching ||
              donorResQuery.isRefetching ||
              donationsQuery.isRefetching
            }
            onRefresh={() => {
              myListingsQuery.refetch();
              donorResQuery.refetch();
              donationsQuery.refetch();
            }}
          />
        }>
        {tab === 'donations' ? (
          donationsQuery.isLoading ? (
            <LoadingSkeleton height={120} />
          ) : donationsQuery.error ? (
            <ErrorState
              message={(donationsQuery.error as unknown as ApiError).message}
              onRetry={() => donationsQuery.refetch()}
            />
          ) : incomingDonations.length === 0 ? (
            <EmptyState
              title="No NGO donation requests"
              description="Listings with ASSISTED or BOTH mode can be requested in bulk by verified NGOs."
            />
          ) : (
            incomingDonations.map(don => {
              const linkedListing = listings.find(l => l.id === don.food_listing_id);
              return (
                <View key={don.id} style={[styles.ngoCard, shadows.card]}>
                  <View style={styles.ngoCardHeader}>
                    <Text style={styles.ngoCardTitle} numberOfLines={1}>
                      {linkedListing?.title ?? `Listing #${don.food_listing_id}`}
                    </Text>
                    <StatusBadge label={don.status} />
                  </View>
                  <Text style={styles.ngoCardMeta}>
                    NGO #{don.ngo_id} · Requested {don.quantity}{' '}
                    {linkedListing?.quantity_unit ?? 'units'}
                  </Text>
                  {don.ngo_message ? (
                    <Text style={styles.ngoCardNote}>{don.ngo_message}</Text>
                  ) : null}
                  {don.status === 'PENDING' ? (
                    <View style={styles.actionRow}>
                      <Pressable
                        onPress={() => acceptDonationMutation.mutate(don.id)}
                        disabled={acceptDonationMutation.isPending}
                        style={styles.confirmPill}>
                        <Text style={styles.confirmPillText}>
                          Accept NGO Donation
                        </Text>
                      </Pressable>
                    </View>
                  ) : don.status === 'ACCEPTED' ||
                    don.status === 'READY_FOR_COLLECTION' ? (
                    <View style={styles.actionRow}>
                      <Pressable
                        onPress={() => initiateNgoHandoverMutation.mutate(don)}
                        disabled={initiateNgoHandoverMutation.isPending}
                        style={styles.confirmPill}>
                        <Text style={styles.confirmPillText}>
                          Initiate NGO Handover
                        </Text>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              );
            })
          )
        ) : tab === 'reservations' ? (
          donorResQuery.isLoading ? (
            <LoadingSkeleton height={120} />
          ) : donorResQuery.error ? (
            <ErrorState
              message={(donorResQuery.error as unknown as ApiError).message}
              onRetry={() => donorResQuery.refetch()}
            />
          ) : reservations.length === 0 ? (
            <EmptyState
              title="No incoming reservations"
              description="Publish a food listing to start receiving reservation requests."
              actionLabel="Create Listing"
              onAction={() => navigation.navigate('CreateListing')}
            />
          ) : (
            reservations.map(res => (
              <ReservationCard
                key={res.id}
                reservation={res}
                footerSlot={
                  res.status === 'PENDING' ? (
                    <View style={styles.actionRow}>
                      <Pressable
                        onPress={() => setRejectTargetId(res.id)}
                        style={styles.rejectPill}>
                        <Text style={styles.rejectPillText}>Reject</Text>
                      </Pressable>
                      <Pressable
                        onPress={() => confirmMutation.mutate(res.id)}
                        style={styles.confirmPill}>
                        <Text style={styles.confirmPillText}>Confirm</Text>
                      </Pressable>
                    </View>
                  ) : res.status === 'CONFIRMED' ? (
                    <Pressable
                      onPress={() => initiateHandoverMutation.mutate(res.id)}
                      style={styles.confirmPill}>
                      <Text style={styles.confirmPillText}>Handover</Text>
                    </Pressable>
                  ) : undefined
                }
              />
            ))
          )
        ) : myListingsQuery.isLoading ? (
          <LoadingSkeleton height={120} />
        ) : myListingsQuery.error ? (
          <ErrorState
            message={(myListingsQuery.error as unknown as ApiError).message}
            onRetry={() => myListingsQuery.refetch()}
          />
        ) : listings.length === 0 ? (
          <EmptyState
            title="No food listings yet"
            description="Share surplus food with your community in under a minute."
            actionLabel="Create Listing"
            onAction={() => navigation.navigate('CreateListing')}
          />
        ) : (
          listings.map(item => (
            <View key={item.id}>
              <FoodCard
                listing={item}
                onPress={() =>
                  navigation.navigate('FoodListingDetail', {listingId: item.id})
                }
              />
              {item.status === 'AVAILABLE' ? (
                <SecondaryButton
                  title="Cancel Listing"
                  onPress={() => cancelListingMutation.mutate(item.id)}
                  style={styles.cancelListingBtn}
                />
              ) : null}
            </View>
          ))
        )}
      </ScrollView>

      <Modal
        transparent
        visible={rejectTargetId !== null}
        animationType="fade"
        onRequestClose={() => setRejectTargetId(null)}>
        <View style={styles.modalBackdrop}>
          <View style={[styles.modalCard, shadows.elevated]}>
            <Text style={styles.modalTitle}>Reject Reservation</Text>
            <AppInput
              label="Rejection Reason"
              placeholder="Unable to fulfill this reservation."
              value={rejectReason}
              onChangeText={setRejectReason}
            />
            <View style={styles.actionRow}>
              <SecondaryButton
                title="Cancel"
                onPress={() => setRejectTargetId(null)}
                style={styles.halfBtn}
              />
              <PrimaryButton
                title="Submit"
                loading={rejectMutation.isPending}
                disabled={rejectReason.trim().length === 0}
                onPress={() => {
                  if (rejectTargetId !== null) {
                    rejectMutation.mutate({
                      id: rejectTargetId,
                      reason: rejectReason.trim(),
                    });
                  }
                }}
                style={styles.halfBtn}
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
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
  },
  addBtnText: {...typography.label, color: colors.primaryGreen},
  segmentRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  segment: {
    flex: 1,
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.full,
    backgroundColor: colors.background,
    alignItems: 'center',
  },
  segmentActive: {backgroundColor: colors.primaryGreen},
  segmentText: {...typography.label, color: colors.textSecondary},
  segmentTextActive: {color: colors.white},
  content: {padding: spacing.lg, paddingBottom: 112},
  actionRow: {flexDirection: 'row', gap: spacing.sm},
  halfBtn: {flex: 1},
  rejectPill: {
    backgroundColor: colors.dangerBg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
  },
  rejectPillText: {...typography.label, fontSize: 12, color: colors.danger},
  confirmPill: {
    backgroundColor: colors.primaryGreen,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
  },
  confirmPillText: {...typography.label, fontSize: 12, color: colors.white},
  cancelListingBtn: {marginTop: -spacing.xs, marginBottom: spacing.md},
  ngoCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  ngoCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.sm,
  },
  ngoCardTitle: {...typography.bodyMedium, color: colors.textPrimary, fontWeight: '700', flex: 1},
  ngoCardMeta: {...typography.caption, color: colors.primaryGreen, fontWeight: '600'},
  ngoCardNote: {...typography.body, color: colors.textSecondary, marginBottom: spacing.xs},
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  modalCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.xl,
  },
  modalTitle: {...typography.h3, marginBottom: spacing.md},
});
