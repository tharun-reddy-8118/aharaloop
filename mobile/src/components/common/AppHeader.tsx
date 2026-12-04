import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {ArrowLeft} from 'lucide-react-native';

import {colors, radius, shadows, spacing, typography} from '../../theme/tokens';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  bottomSlot?: React.ReactNode;
  variant?: 'default' | 'hero';
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  title,
  subtitle,
  onBack,
  rightSlot,
  bottomSlot,
  variant = 'default',
}) => {
  if (variant === 'hero') {
    return (
      <View style={[styles.heroWrap, shadows.elevated]}>
        <View style={styles.heroCircleOne} />
        <View style={styles.heroCircleTwo} />
        <View style={styles.heroTopRow}>
          <View style={styles.leftRow}>
            {onBack ? (
              <Pressable
                onPress={onBack}
                style={styles.heroBackBtn}
                hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
                <ArrowLeft size={20} color={colors.white} />
              </Pressable>
            ) : null}
            <View style={styles.titleContainer}>
              <Text style={styles.heroTitle} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.heroSubtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
          </View>
          {rightSlot ? <View>{rightSlot}</View> : null}
        </View>
        {bottomSlot ? <View style={styles.bottomSlot}>{bottomSlot}</View> : null}
      </View>
    );
  }

  return (
    <View style={styles.header}>
      <View style={styles.leftRow}>
        {onBack ? (
          <Pressable
            onPress={onBack}
            style={styles.backButton}
            hitSlop={{top: 10, bottom: 10, left: 10, right: 10}}>
            <ArrowLeft size={22} color={colors.textPrimary} />
          </Pressable>
        ) : null}
        <View style={styles.titleContainer}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={styles.subtitle} numberOfLines={1}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {rightSlot ? <View>{rightSlot}</View> : null}
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  heroWrap: {
    backgroundColor: colors.primaryGreen,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  heroCircleOne: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: radius.full,
    backgroundColor: colors.deepGreen,
    opacity: 0.45,
    top: -50,
    right: -30,
  },
  heroCircleTwo: {
    position: 'absolute',
    width: 80,
    height: 80,
    borderRadius: radius.full,
    backgroundColor: colors.secondaryGreen,
    opacity: 0.25,
    bottom: -25,
    right: 75,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  heroBackBtn: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  heroTitle: {
    ...typography.h2,
    color: colors.white,
  },
  heroSubtitle: {
    ...typography.caption,
    color: colors.lightGreen,
    marginTop: 2,
  },
  bottomSlot: {
    marginTop: spacing.md,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  backButton: {
    marginRight: spacing.md,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleContainer: {
    flex: 1,
  },
  title: {
    ...typography.h3,
  },
  subtitle: {
    ...typography.caption,
  },
});
