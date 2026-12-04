import React from 'react';
import {Image, Pressable, StyleSheet, Text, View} from 'react-native';
import {Clock, MapPin, ShieldCheck} from 'lucide-react-native';

import {colors, radius, shadows, spacing, typography} from '../../theme/tokens';
import {FoodListing, NearbyFoodListing} from '../../types/models';
import {StatusBadge} from '../common/StatusBadge';

interface FoodCardProps {
  listing: FoodListing | NearbyFoodListing;
  onPress: () => void;
}

const COVER_BY_CATEGORY: Record<string, number> = {
  COOKED_MEALS: require('../../assets/images/banner_nearby.jpg'),
  BAKERY: require('../../assets/images/banner_share.jpg'),
  FRUITS: require('../../assets/images/banner_handover.jpg'),
  VEGETABLES: require('../../assets/images/banner_nearby.jpg'),
  GROCERIES: require('../../assets/images/banner_share.jpg'),
  PACKAGED_FOOD: require('../../assets/images/banner_handover.jpg'),
  OTHER: require('../../assets/images/banner_nearby.jpg'),
};

const FoodCardComponent: React.FC<FoodCardProps> = ({listing, onPress}) => {
  const isNearby = 'distance_km' in listing;
  const remaining = isNearby ? listing.remaining_quantity : listing.quantity;
  const coverSource =
    COVER_BY_CATEGORY[listing.category] ??
    require('../../assets/images/banner_nearby.jpg');

  const untilTime = new Date(listing.available_until).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${listing.title}, ${remaining} ${listing.quantity_unit} remaining, ${
        isNearby ? `${listing.distance_km} km away` : 'pickup available'
      }`}
      android_ripple={{color: colors.mintTint}}
      style={({pressed}) => [
        styles.card,
        shadows.card,
        pressed && styles.pressed,
      ]}>
      <View style={styles.cover}>
        <Image source={coverSource} resizeMode="cover" style={styles.coverImg} />
        <View style={styles.coverScrim} />

        <View style={styles.coverContent}>
          <View style={styles.coverTop}>
            <View style={styles.timeGlass}>
              <Clock size={12} color={colors.white} />
              <Text style={styles.timeGlassText}>Until {untilTime}</Text>
            </View>

            {listing.food_safety_verified ? (
              <View style={styles.ratingBox}>
                <ShieldCheck size={12} color={colors.white} />
                <Text style={styles.ratingText}>SAFE</Text>
              </View>
            ) : (
              <StatusBadge label={listing.status} />
            )}
          </View>

          <View style={styles.offerStrip}>
            <Text style={styles.offerText}>
              {remaining} {listing.quantity_unit.toUpperCase()} LEFT · COMMUNITY SHARE
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <View
            style={[
              styles.dietBox,
              {
                borderColor: listing.is_vegetarian
                  ? colors.primaryGreen
                  : colors.danger,
              },
            ]}>
            <View
              style={[
                styles.dietDot,
                {
                  backgroundColor: listing.is_vegetarian
                    ? colors.primaryGreen
                    : colors.danger,
                },
              ]}
            />
          </View>
          <Text style={styles.title} numberOfLines={1}>
            {listing.title}
          </Text>
        </View>

        <Text style={styles.categoryLine} numberOfLines={1}>
          {listing.category.replace(/_/g, ' ')} · {listing.storage_type} ·{' '}
          {listing.pickup_address}
        </Text>

        <View style={styles.divider} />

        <View style={styles.footer}>
          <View style={styles.distRow}>
            <MapPin size={14} color={colors.primaryGreen} />
            <Text style={styles.distText}>
              {isNearby ? `${listing.distance_km} km away` : 'Pickup available'}
            </Text>
          </View>
          <View style={styles.reserveTag}>
            <Text style={styles.reserveTagText}>Reserve →</Text>
          </View>
        </View>
      </View>
    </Pressable>
  );
};

export const FoodCard = React.memo(FoodCardComponent);

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg + 2,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.94,
  },
  cover: {
    height: 158,
    position: 'relative',
    overflow: 'hidden',
  },
  coverContent: {
    flex: 1,
    padding: spacing.md,
    justifyContent: 'space-between',
  },
  coverImg: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    width: '100%',
    height: '100%',
  },
  coverScrim: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(12, 26, 18, 0.34)',
  },
  coverTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  timeGlass: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(15, 42, 27, 0.78)',
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: spacing.xs + 1,
    borderRadius: radius.full,
  },
  timeGlassText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.white,
    fontWeight: '700',
  },
  ratingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.success,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 1,
    borderRadius: radius.sm,
  },
  ratingText: {
    fontSize: 11,
    color: colors.white,
    fontWeight: '800',
  },
  offerStrip: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryGreen,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.sm + 2,
  },
  offerText: {
    fontSize: 12,
    color: colors.white,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  body: {
    padding: spacing.lg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.xs,
  },
  dietBox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dietDot: {
    width: 8,
    height: 8,
    borderRadius: radius.full,
  },
  title: {
    ...typography.h3,
    flex: 1,
  },
  categoryLine: {
    ...typography.caption,
    marginBottom: spacing.md,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginBottom: spacing.sm + 2,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  distRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  distText: {
    ...typography.label,
    fontSize: 12,
    color: colors.textPrimary,
  },
  reserveTag: {
    backgroundColor: colors.lightGreen,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  reserveTagText: {
    ...typography.label,
    fontSize: 12,
    color: colors.primaryGreen,
  },
});
