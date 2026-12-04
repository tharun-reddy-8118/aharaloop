import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

import {colors, radius, spacing, typography} from '../../theme/tokens';

export interface TimelineStep {
  label: string;
}

interface TimelineProgressProps {
  steps: TimelineStep[];
  activeStep: number;
  failedLabel?: string;
}

export const TimelineProgress: React.FC<TimelineProgressProps> = ({
  steps,
  activeStep,
  failedLabel,
}) => {
  if (failedLabel) {
    return (
      <View style={styles.failedWrap}>
        <View style={styles.failedDot} />
        <Text style={styles.failedText}>{failedLabel}</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {steps.map((step, index) => {
        const isDone = index <= activeStep;
        const isLast = index === steps.length - 1;
        return (
          <React.Fragment key={step.label}>
            <View style={styles.stepItem}>
              <View style={[styles.dot, isDone && styles.dotActive]}>
                {isDone ? <View style={styles.innerDot} /> : null}
              </View>
              <Text
                style={[styles.stepLabel, isDone && styles.stepLabelActive]}
                numberOfLines={1}>
                {step.label}
              </Text>
            </View>
            {!isLast ? (
              <View
                style={[
                  styles.connector,
                  index < activeStep && styles.connectorActive,
                ]}
              />
            ) : null}
          </React.Fragment>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 14,
    height: 14,
    borderRadius: radius.full,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotActive: {
    borderColor: colors.primaryGreen,
    backgroundColor: colors.primaryGreen,
  },
  innerDot: {
    width: 5,
    height: 5,
    borderRadius: radius.full,
    backgroundColor: colors.white,
  },
  stepLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textSecondary,
    fontWeight: '600',
  },
  stepLabelActive: {
    color: colors.deepGreen,
    fontWeight: '700',
  },
  connector: {
    flex: 1,
    height: 2,
    backgroundColor: colors.border,
    marginHorizontal: spacing.xs + 2,
    borderRadius: 1,
  },
  connectorActive: {
    backgroundColor: colors.primaryGreen,
  },
  failedWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.dangerBg,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  failedDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
    backgroundColor: colors.danger,
  },
  failedText: {
    ...typography.caption,
    fontSize: 12,
    color: colors.danger,
    fontWeight: '600',
  },
});

