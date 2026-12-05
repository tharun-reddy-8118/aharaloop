import React, {useState} from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useMutation, useQuery, useQueryClient} from '@tanstack/react-query';
import {
  AlertTriangle,
  Clock,
  MapPin,
  Navigation,
  ShieldCheck,
} from 'lucide-react-native';

import {listingsApi} from '../../../api/endpoints/listings.api';
import {reservationsApi} from '../../../api/endpoints/reservations.api';
import {safetyApi} from '../../../api/endpoints/safety.api';
import {ApiError} from '../../../api/interceptors';
import {
  AppHeader,
  AppInput,
  CommunityMap,
  ErrorState,
  LoadingSkeleton,
  PrimaryButton,
  SecondaryButton,
  StatusBadge,
  useFeedbackDialog,
} from '../../../components/common';
import {ENV, resolveMediaUrl} from '../../../config/env';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {useAuthStore} from '../../../store/authStore';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';
import {openDirectionsInMaps} from '../../../utils/maps';

type Props = NativeStackScreenProps<AppStackParamList, 'FoodListingDetail'>;

export const FoodListingDetailScreen: React.FC<Props> = ({route, navigation}) => {
  const {listingId} = route.params;
  const queryClient = useQueryClient();
  const {showDialog} = useFeedbackDialog();
  const currentUser = useAuthStore(s => s.user);
  const [quantity, setQuantity] = useState('1');
  const [message, setMessage] = useState('');
  const [reportText, setReportText] = useState('');
  const [showReport, setShowReport] = useState(false);

  const {data: listing, isLoading, error, refetch} = useQuery({
    queryKey: ['listing', listingId],
    queryFn: () => listingsApi.getById(listingId),
  });

  const {data: images} = useQuery({
    queryKey: ['listing-images', listingId],
    queryFn: () => listingsApi.getImages(listingId),
  });

  const reserveMutation = useMutation({
    mutationFn: () =>
      reservationsApi.create({
        food_listing_id: listingId,
        quantity: Number(quantity) || 1,
        recipient_message: message.trim() || undefined,
      }),
    onSuccess: createdRes => {
      queryClient.invalidateQueries({queryKey: ['nearby-listings']});
      queryClient.invalidateQueries({queryKey: ['my-reservations']});
      queryClient.invalidateQueries({queryKey: ['listing', listingId]});
      showDialog({
        tone: 'success',
        badgeLabel: 'Reservation Requested',
        title: 'Pickup Claim Submitted!',
        message: `Reserved ${createdRes.quantity} ${
          listing?.quantity_unit ?? 'servings'
        }. Once the donor confirms, track pickup handover in Activity.`,
        confirmLabel: 'View My Pickups',
        onConfirm: () =>
          navigation.navigate('MainTabs', {screen: 'Activity'}),
        secondaryLabel: 'Back to Feed',
        onSecondary: () => navigation.goBack(),
      });
    },
    onError: err => {
      const e = err as unknown as ApiError;
      showDialog({
        tone: 'danger',
        title: 'Reservation Failed',
        message: e.message,
        confirmLabel: 'OK',
      });
    },
  });

  const reportMutation = useMutation({
    mutationFn: () =>
      safetyApi.createQualityReport({
        food_listing_id: listingId,
        issue_type: 'OTHER',
        description: reportText.trim(),
      }),
    onSuccess: () => {
      setShowReport(false);
      setReportText('');
      showDialog({
        tone: 'info',
        badgeLabel: 'Report Recorded',
        title: 'Thank You for Reporting',
        message: 'Our community safety team will review this food report.',
        confirmLabel: 'Done',
      });
    },
    onError: err => {
      const e = err as unknown as ApiError;
      showDialog({
        tone: 'danger',
        title: 'Report Failed',
        message: e.message,
        confirmLabel: 'OK',
      });
    },
  });

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader title="Food Details" onBack={() => navigation.goBack()} />
      {isLoading ? (
        <View style={styles.padded}>
          <LoadingSkeleton height={180} />
          <LoadingSkeleton height={120} />
        </View>
      ) : error || !listing ? (
        <ErrorState
          message={(error as unknown as ApiError)?.message ?? 'Listing not found'}
          onRetry={() => refetch()}
        />
      ) : (
        <ScrollView contentContainerStyle={styles.content}>
          {images && images.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.imageRow}>
              {images.map(img => (
                <Image
                  key={img.id}
                  source={{uri: resolveMediaUrl(img.image_url)}}
                  style={styles.foodImage}
                />
              ))}
            </ScrollView>
          ) : null}

          <View style={[styles.card, shadows.card]}>
            <View style={styles.rowBetween}>
              <StatusBadge label={listing.category} />
              <StatusBadge label={listing.status} />
            </View>
            <Text style={styles.title}>{listing.title}</Text>
            {listing.description ? (
              <Text style={styles.body}>{listing.description}</Text>
            ) : null}

            <View style={styles.metaList}>
              <View style={styles.metaRow}>
                <MapPin size={16} color={colors.primaryGreen} />
                <Text style={styles.metaText}>{listing.pickup_address}</Text>
              </View>
              <View style={styles.metaRow}>
                <Clock size={16} color={colors.primaryGreen} />
                <Text style={styles.metaText}>
                  Pickup until {new Date(listing.available_until).toLocaleString()}
                </Text>
              </View>
              {listing.food_safety_verified ? (
                <View style={styles.metaRow}>
                  <ShieldCheck size={16} color={colors.success} />
                  <Text style={[styles.metaText, {color: colors.success}]}>
                    Food Safety Verified
                  </Text>
                </View>
              ) : null}
            </View>

            <Text style={styles.infoLine}>
              Quantity: {listing.quantity} {listing.quantity_unit} · Storage:{' '}
              {listing.storage_type} · {listing.is_vegetarian ? 'Vegetarian' : 'Non-Veg'}
            </Text>
            {listing.allergen_info.length > 0 ? (
              <Text style={styles.allergens}>
                Allergens: {listing.allergen_info.join(', ')}
              </Text>
            ) : null}
          </View>

          <View style={[styles.mapCard, shadows.card]}>
            <View style={styles.miniMap}>
              <CommunityMap
                center={{latitude: listing.latitude, longitude: listing.longitude}}
                zoom={14}
                interactive={false}
                showUserPin={false}
                markers={[
                  {
                    id: listing.id,
                    latitude: listing.latitude,
                    longitude: listing.longitude,
                    title: listing.title,
                    badgeText: `${listing.quantity} ${listing.quantity_unit}`,
                  },
                ]}
              />
            </View>
            <View style={styles.mapFooter}>
              <Text style={styles.mapAddress} numberOfLines={1}>
                {listing.pickup_address}
              </Text>
              <Pressable
                onPress={() =>
                  openDirectionsInMaps(
                    listing.latitude,
                    listing.longitude,
                    listing.title,
                  )
                }
                accessibilityRole="button"
                style={styles.directionsBtn}>
                <Navigation size={14} color={colors.primaryGreen} />
                <Text style={styles.directionsText}>Directions</Text>
              </Pressable>
            </View>
          </View>

          {listing.donor_id !== currentUser?.id && listing.status === 'AVAILABLE' ? (
            <View style={[styles.card, shadows.card]}>
              <Text style={styles.sectionTitle}>Reserve Food</Text>
              <AppInput
                label={`Quantity (${listing.quantity_unit})`}
                keyboardType="number-pad"
                value={quantity}
                onChangeText={setQuantity}
              />
              <AppInput
                label="Message for Donor (optional)"
                placeholder="I can collect this within 30 minutes."
                value={message}
                onChangeText={setMessage}
              />
              <PrimaryButton
                title="Confirm Reservation"
                loading={reserveMutation.isPending}
                onPress={() => reserveMutation.mutate()}
              />
            </View>
          ) : null}

          <View style={[styles.card, shadows.card]}>
            <SecondaryButton
              title={showReport ? 'Cancel Report' : 'Report Food Quality Issue'}
              leftIcon={<AlertTriangle size={16} color={colors.primaryGreen} />}
              onPress={() => setShowReport(s => !s)}
            />
            {showReport ? (
              <View style={styles.reportBox}>
                <AppInput
                  label="Describe the issue"
                  placeholder="Provide details (min 5 characters)..."
                  value={reportText}
                  onChangeText={setReportText}
                />
                <PrimaryButton
                  title="Submit Quality Report"
                  loading={reportMutation.isPending}
                  disabled={reportText.trim().length < 5}
                  onPress={() => reportMutation.mutate()}
                />
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  padded: {padding: spacing.lg},
  content: {padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl},
  imageRow: {gap: spacing.md},
  foodImage: {
    width: 240,
    height: 150,
    borderRadius: radius.lg,
    backgroundColor: colors.border,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  title: {...typography.h2, marginBottom: spacing.xs},
  body: {...typography.body, color: colors.textSecondary, marginBottom: spacing.md},
  metaList: {gap: spacing.xs + 2, marginBottom: spacing.md},
  metaRow: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  metaText: {...typography.body, flex: 1},
  infoLine: {...typography.label, color: colors.deepGreen},
  allergens: {...typography.caption, color: colors.warningText, marginTop: spacing.xs},
  mapCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.border,
  },
  miniMap: {height: 170, width: '100%'},
  mapFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  mapAddress: {
    ...typography.caption,
    color: colors.textPrimary,
    flex: 1,
  },
  directionsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.lightGreen,
    paddingHorizontal: spacing.md,
    minHeight: 36,
    borderRadius: radius.full,
  },
  directionsText: {
    ...typography.label,
    fontSize: 12,
    color: colors.primaryGreen,
  },
  sectionTitle: {...typography.h3, marginBottom: spacing.md},
  reportBox: {marginTop: spacing.md},
});

