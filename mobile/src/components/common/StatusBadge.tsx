import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

import {colors, radius, spacing, typography} from '../../theme/tokens';

type BadgeTone = 'success' | 'warning' | 'danger' | 'neutral';

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
}

const TONE_STYLES: Record<BadgeTone, {bg: string; text: string}> = {
  success: {bg: colors.lightGreen, text: colors.success},
  warning: {bg: '#FDF4E3', text: '#B87614'},
  danger: {bg: '#FBEAEA', text: colors.danger},
  neutral: {bg: colors.background, text: colors.textSecondary},
};

export function getStatusTone(status: string): BadgeTone {
  const upper = status.toUpperCase();
  if (
    [
      'AVAILABLE',
      'CONFIRMED',
      'VERIFIED',
      'COMPLETED',
      'DELIVERED',
      'ACTIVE',
      'APPROVED',
      'ACCEPTED',
      'COLLECTED',
      'DISTRIBUTED',
    ].includes(upper)
  ) {
    return 'success';
  }
  if (
    [
      'PENDING',
      'UNDER_REVIEW',
      'IN_PROGRESS',
      'ASSIGNED',
      'RESERVED',
      'READY_FOR_COLLECTION',
    ].includes(upper)
  ) {
    return 'warning';
  }
  if (['REJECTED', 'CANCELLED', 'EXPIRED', 'FAILED', 'SUSPENDED'].includes(upper)) {
    return 'danger';
  }
  return 'neutral';
}

const TONE_ACCENT: Record<BadgeTone, string> = {
  success: colors.primaryGreen,
  warning: colors.warning,
  danger: colors.danger,
  neutral: colors.textSecondary,
};

export function getStatusAccentColor(status: string): string {
  return TONE_ACCENT[getStatusTone(status)];
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({label, tone}) => {
  const resolved = TONE_STYLES[tone ?? getStatusTone(label)];

  return (
    <View style={[styles.badge, {backgroundColor: resolved.bg}]}>
      <Text style={[styles.text, {color: resolved.text}]}>
        {label.replace(/_/g, ' ')}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  text: {
    ...typography.caption,
    fontWeight: '600',
  },
});

