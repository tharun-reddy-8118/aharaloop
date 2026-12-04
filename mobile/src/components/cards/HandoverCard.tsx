import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {
  Calendar,
  HandHeart,
  MapPin,
  ShieldCheck,
  Star,
} from 'lucide-react-native';

import {colors, radius, shadows, spacing, typography} from '../../theme/tokens';
import {FoodHandover, HandoverStatus} from '../../types/models';
import {formatActivityTime, formatHandoverType} from '../../utils/formatters';
import {PrimaryButton} from '../common/PrimaryButton';
import {SecondaryButton} from '../common/SecondaryButton';
import {getStatusAccentColor, StatusBadge} from '../common/StatusBadge';
import {TimelineProgress, TimelineStep} from '../common/TimelineProgress';

interface HandoverCardProps {
  handover: FoodHandover;
  listingTitle?: string;
  pickupAddress?: string;
  actionLoading?: boolean;
  onPress?: () => void;
  onVerify?: (id: number) => void;
  onComplete?: (id: number) => void;
  onRate?: (id: number) => void;
}

const HANDOVER_STEPS: TimelineStep[] = [
  {label: 'Scheduled'},
  {label: 'Verified'},
  {label: 'Completed'},
];

const STEP_BY_STATUS: Partial<Record<HandoverStatus, number>> = {
  PENDING: 0,
  IN_PROGRESS: 1,
  COMPLETED: 2,
};

const FAILED_BY_STATUS: Partial<Record<HandoverStatus, string>> = {
  FAILED: 'Handover could not be completed',
  CANCELLED: 'Handover was cancelled',
};

const HandoverCardComponent: React.FC<HandoverCardProps> = ({
  handover,
  listingTitle,
  pickupAddress,
  actionLoading = false,
  onPress,
  onVerify,
  onComplete,
  onRate,
}) => {
  const accent = getStatusAccentColor(handover.status);
  const title =
    listingTitle ?? `Community Handover #${handover.id}`;
  const timestamp =
    handover.completed_at ?? handover.started_at ?? handover.created_at;

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${title}, ${formatHandoverType(handover.handover_type)}, status ${handover.status}`}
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
            <HandHeart size={18} color={colors.deepGreen} />
          </View>
          <View style={styles.titleBlock}>
            <Text style={styles.title} numberOfLines={1}>
              {title}
            </Text>
            <View style={styles.metaRow}>
              <Calendar size={12} color={colors.textSecondary} />
              <Text style={styles.metaText} numberOfLines={1}>
                {formatHandoverType(handover.handover_type)} ·{' '}
                {formatActivityTime(timestamp)}
              </Text>
            </View>
          </View>
          <StatusBadge label={handover.status} />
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
          steps={HANDOVER_STEPS}
          activeStep={STEP_BY_STATUS[handover.status] ?? 0}
          failedLabel={FAILED_BY_STATUS[handover.status]}
        />

        {handover.received_by_name ? (
          <View style={styles.receiverPill}>
            <ShieldCheck size={14} color={colors.primaryGreen} />
            <Text style={styles.receiverText}>
              Collected by {handover.received_by_name}
            </Text>
          </View>
        ) : null}

        {handover.handover_notes ? (
          <Text style={styles.notes} numberOfLines={2}>
            {handover.handover_notes}
          </Text>
        ) : null}

        {handover.status === 'PENDING' && onVerify ? (
          <PrimaryButton
            title="Verify Handover"
            loading={actionLoading}
            onPress={() => onVerify(handover.id)}
          />
        ) : null}

        {handover.status === 'IN_PROGRESS' && onComplete ? (
          <PrimaryButton
            title="Complete Collection"
            loading={actionLoading}
            onPress={() => onComplete(handover.id)}
          />
        ) : null}

        {handover.status === 'COMPLETED' && onRate ? (
          <SecondaryButton
            title="Share Experience Rating"
            leftIcon={<Star size={16} color={colors.primaryGreen} />}
            onPress={() => onRate(handover.id)}
          />
        ) : null}
      </View>
    </Pressable>
  );
};

export const HandoverCard = React.memo(HandoverCardComponent);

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
    backgroundColor: colors.creamSurface,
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
    flex: 1,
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
  receiverPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.lightGreen,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
  },
  receiverText: {
    ...typography.caption,
    color: colors.deepGreen,
    fontWeight: '600',
  },
  notes: {
    ...typography.caption,
    color: colors.textSecondary,
    fontStyle: 'italic',
  },
});

