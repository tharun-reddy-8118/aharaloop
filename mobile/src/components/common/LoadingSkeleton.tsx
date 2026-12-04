import React from 'react';
import {StyleSheet, View, ViewStyle} from 'react-native';

import {colors, radius, spacing} from '../../theme/tokens';

interface LoadingSkeletonProps {
  height?: number;
  style?: ViewStyle;
}

export const LoadingSkeleton: React.FC<LoadingSkeletonProps> = ({
  height = 88,
  style,
}) => {
  return <View style={[styles.skeleton, {height}, style]} />;
};

const styles = StyleSheet.create({
  skeleton: {
    backgroundColor: colors.border,
    borderRadius: radius.md,
    marginBottom: spacing.md,
    opacity: 0.65,
  },
});

