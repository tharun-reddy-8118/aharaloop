import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {
  Calendar,
  ChevronRight,
  MapPin,
  MessageSquareQuote,
  Package,
  UtensilsCrossed,
} from 'lucide-react-native';

import {colors, radius, shadows, spacing, typography} from '../../theme/tokens';
import {
  DonorFoodReservation,
  FoodReservation,
  ReservationStatus,
} from '../../types/models';
import {formatActivityTime} from '../../utils/formatters';
import {getStatusAccentColor, StatusBadge} from '../common/StatusBadge';
import {TimelineProgress, TimelineStep} from '../common/TimelineProgress';

interface ReservationCardProps {
  reservation: FoodReservation | DonorFoodReservation;
  listingTitle?: string;
  pickupAddress?: string;
  onPress?: () => void;
  footerSlot?: React.ReactNode;
}

const RESERVATION_STEPS: TimelineStep[] = [
  {label: 'Requested'},
  {label: 'Confirmed'},
  {label: 'Collected'},
];

const STEP_INDEX_BY_STATUS: Partial<Record<ReservationStatus, number>> = {
  PENDING: 0,
  CONFIRMED: 1,
  COLLECTED: 2,
};

const FAILED_COPY_BY_STATUS: Partial<Record<ReservationStatus, string>> = {
  CANCELLED: 'Reservation cancelled by requester',
  REJECTED: 'Declined by food donor',
  EXPIRED: 'Pickup window expired',
};

const ReservationCardComponent: React.FC<ReservationCardProps> = ({
  reservation,
  listingTitle,
  pickupAddress,
  onPress,
  footerSlot,
}) => {
  const isDonorItem = 'listing_title' in reservation;
  const resolvedTitle =
    listingTitle ??
    (isDonorItem
      ? reservation.listing_title
      : `Community Surplus #${reservation.food_listing_id}`);

  const accent = getStatusAccentColor(reservation.status);
  const activeStep = STEP_INDEX_BY_STATUS[reservation.status] ?? 0;
  const failedLabel = FAILED_COPY_BY_STATUS[reservation.status];

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${resolvedTitle}, ${reservation.quantity} servings, status ${reservation.status}`}
      android_ripple={{color: colors.mintTint}}
      style={({pressed}) => [
        styles.card,
        shadows.card,
        pressed && onPress ? styles.pressed : null,
      ]}>
      <View style={[styles.accentStripe, {backgroundColor: accent}]} />

      <View style={styles.inner}>
        <View style={styles.header}>
          <View style={styles.iconTile}>
            <UtensilsCrossed size={18} color={colors.primaryGreen} />
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.title} numberOfLines={1}>
              {resolvedTitle}
            </Text>
            <View style={styles.metaRow}>
              <Calendar size={12} color={colors.textSecondary} />
              <Text style={styles.metaText} numberOfLines={1}>
                {formatActivityTime(reservation.reserved_at)}
              </Text>
            </View>
          </View>
          <StatusBadge label={reservation.status} />
        </View>

        {pickupAddress ? (
          <View style={styles.addressRow}>
            <MapPin size={13} color={colors.primaryGreen} />
            <Text style={styles.addressText} numberOfLines={1}>
              {pickupAddress}
            </Text>
          </View>
        ) : null}

        <TimelineProgress
          steps={RESERVATION_STEPS}
          activeStep={activeStep}
          failedLabel={failedLabel}
        />

        {reservation.recipient_message ? (
          <View style={styles.quoteBox}>
            <MessageSquareQuote size={14} color={colors.primaryGreen} />
            <Text style={styles.note} numberOfLines={2}>
              “{reservation.recipient_message}”
            </Text>
          </View>
        ) : null}

        {reservation.rejection_reason ? (
          <View style={styles.rejectBox}>
            <Text style={styles.rejectReason}>
              Note: {reservation.rejection_reason}
            </Text>
          </View>
        ) : null}

        <View style={styles.bottomRow}>
          <View style={styles.qtyPill}>
            <Package size={13} color={colors.deepGreen} />
            <Text style={styles.qtyText}>
              {reservation.quantity} servings
            </Text>
          </View>

          <View style={styles.footerActions}>
            {footerSlot}
            {onPress ? (
              <View style={styles.detailsPill}>
                <Text style={styles.detailsText}>Details</Text>
                <ChevronRight size={14} color={colors.primaryGreen} />
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </Pressable>
  );
};

export const ReservationCard = React.memo(ReservationCardComponent);

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderRadius: radius.lg + 2,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.94,
  },
  accentStripe: {
    width: 5,
  },
  inner: {
    flex: 1,
    padding: spacing.lg,
    gap: spacing.sm + 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  iconTile: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleBlock: {
    flex: 1,
  },
  title: {
    ...typography.bodyMedium,
    fontWeight: '700',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  metaText: {
    ...typography.caption,
  },
  addressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  addressText: {
    ...typography.caption,
    color: colors.deepGreen,
    fontWeight: '600',
    flex: 1,
  },
  quoteBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  note: {
    ...typography.caption,
    color: colors.textPrimary,
    fontStyle: 'italic',
    flex: 1,
  },
  rejectBox: {
    backgroundColor: colors.dangerBg,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  rejectReason: {
    ...typography.caption,
    color: colors.danger,
    fontWeight: '600',
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    gap: spacing.sm,
  },
  qtyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.creamSurface,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.full,
  },
  qtyText: {
    ...typography.label,
    fontSize: 12,
    color: colors.deepGreen,
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  detailsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    minHeight: 36,
  },
  detailsText: {
    ...typography.label,
    fontSize: 12,
    color: colors.primaryGreen,
  },
});
