import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  AccessibilityInfo,
  Image,
  ImageSourcePropType,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import {ArrowRight} from 'lucide-react-native';

import {colors, radius, shadows, spacing, typography} from '../../theme/tokens';

export interface BannerSlide {
  id: string;
  badge: string;
  title: string;
  subtitle: string;
  ctaLabel?: string;
  backgroundColor: string;
  accentColor: string;
  image?: ImageSourcePropType;
  icon: React.ReactNode;
  onPress?: () => void;
}

interface BannerCarouselProps {
  slides: BannerSlide[];
  autoPlayMs?: number;
}

const BANNER_HEIGHT = 188;
const CARD_GAP = spacing.md;

export const BannerCarousel: React.FC<BannerCarouselProps> = ({
  slides,
  autoPlayMs = 5000,
}) => {
  const {width: windowWidth} = useWindowDimensions();
  const cardWidth = Math.max(260, windowWidth - spacing.lg * 2);
  const snapInterval = cardWidth + CARD_GAP;

  const scrollRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(enabled => {
        if (mounted) {
          setReduceMotion(enabled);
        }
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const scrollToIndex = useCallback(
    (index: number) => {
      setActiveIndex(index);
      scrollRef.current?.scrollTo({
        x: index * snapInterval,
        animated: !reduceMotion,
      });
    },
    [reduceMotion, snapInterval],
  );

  useEffect(() => {
    if (slides.length <= 1 || autoPlayMs <= 0 || isPaused || reduceMotion) {
      return;
    }
    const timer = setInterval(() => {
      setActiveIndex(prev => {
        const next = (prev + 1) % slides.length;
        scrollRef.current?.scrollTo({
          x: next * snapInterval,
          animated: true,
        });
        return next;
      });
    }, autoPlayMs);

    return () => clearInterval(timer);
  }, [autoPlayMs, isPaused, reduceMotion, slides.length, snapInterval]);

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const index = Math.round(offsetX / snapInterval);
    if (index >= 0 && index < slides.length) {
      setActiveIndex(index);
    }
    setIsPaused(false);
  };

  return (
    <View style={styles.wrapper}>
      <ScrollView
        ref={scrollRef}
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={snapInterval}
        decelerationRate="fast"
        onScrollBeginDrag={() => setIsPaused(true)}
        onMomentumScrollEnd={handleMomentumEnd}
        contentContainerStyle={styles.scrollContent}>
        {slides.map(slide => (
          <Pressable
            key={slide.id}
            onPress={slide.onPress}
            disabled={!slide.onPress}
            accessibilityRole={slide.onPress ? 'button' : 'summary'}
            accessibilityLabel={`${slide.badge}. ${slide.title}. ${slide.subtitle}`}
            android_ripple={{color: 'rgba(255,255,255,0.2)'}}
            style={({pressed}) => [
              styles.card,
              shadows.elevated,
              {
                width: cardWidth,
                height: BANNER_HEIGHT,
                backgroundColor: slide.backgroundColor,
              },
              pressed && styles.pressed,
            ]}>
            {slide.image ? (
              <Image
                source={slide.image}
                resizeMode="cover"
                style={[
                  styles.bgMedia,
                  {width: cardWidth, height: BANNER_HEIGHT},
                ]}
              />
            ) : null}

            <View
              style={[
                styles.scrim,
                {width: cardWidth, height: BANNER_HEIGHT},
              ]}
            />

            <View style={styles.contentLayer}>
              <View style={styles.topRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>{slide.badge}</Text>
                </View>
                <View style={styles.iconCircle}>{slide.icon}</View>
              </View>

              <View style={styles.bottomBlock}>
                <Text style={styles.title} numberOfLines={2}>
                  {slide.title}
                </Text>
                <Text style={styles.subtitle} numberOfLines={2}>
                  {slide.subtitle}
                </Text>

                {slide.ctaLabel ? (
                  <View style={styles.ctaPill}>
                    <Text style={styles.ctaText}>{slide.ctaLabel}</Text>
                    <ArrowRight size={14} color={colors.textPrimary} />
                  </View>
                ) : null}
              </View>
            </View>
          </Pressable>
        ))}
      </ScrollView>

      {slides.length > 1 ? (
        <View style={styles.dotsRow}>
          {slides.map((slide, idx) => {
            const isActive = idx === activeIndex;
            return (
              <Pressable
                key={slide.id}
                onPress={() => scrollToIndex(idx)}
                accessibilityRole="button"
                accessibilityLabel={`Slide ${idx + 1} of ${slides.length}`}
                hitSlop={{top: 10, bottom: 10, left: 6, right: 6}}
                style={[styles.dot, isActive && styles.dotActive]}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginHorizontal: -spacing.lg,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    gap: CARD_GAP,
  },
  card: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    position: 'relative',
  },
  pressed: {
    opacity: 0.94,
  },
  bgMedia: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  scrim: {
    position: 'absolute',
    top: 0,
    left: 0,
    backgroundColor: 'rgba(11, 30, 19, 0.50)',
  },
  contentLayer: {
    flex: 1,
    paddingHorizontal: spacing.lg + 2,
    paddingVertical: spacing.lg,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  badge: {
    backgroundColor: 'rgba(255,255,255,0.22)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  badgeText: {
    ...typography.caption,
    fontSize: 11,
    color: colors.white,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255,255,255,0.20)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBlock: {
    maxWidth: '88%',
  },
  title: {
    ...typography.h2,
    fontSize: 20,
    lineHeight: 25,
    color: colors.white,
    marginBottom: 4,
  },
  subtitle: {
    ...typography.caption,
    fontSize: 13,
    lineHeight: 18,
    color: 'rgba(255,255,255,0.92)',
    marginBottom: spacing.sm + 2,
  },
  ctaPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs + 2,
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.full,
  },
  ctaText: {
    ...typography.label,
    fontSize: 12,
    color: colors.textPrimary,
  },
  dotsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.xs + 2,
    marginTop: spacing.sm + 2,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: radius.full,
    backgroundColor: colors.border,
  },
  dotActive: {
    width: 22,
    backgroundColor: colors.primaryGreen,
  },
});
