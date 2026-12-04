import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {
  ArrowRight,
  HeartHandshake,
  Leaf,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';

import {
  BannerCarousel,
  BannerSlide,
  PrimaryButton,
  SecondaryButton,
} from '../../../components/common';
import {AuthStackParamList} from '../../../navigation/AuthNavigator';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';

type Props = NativeStackScreenProps<AuthStackParamList, 'Welcome'>;

const HIGHLIGHTS = [
  {
    icon: MapPin,
    title: 'Nearby Rescue',
    subtitle: 'Find fresh surplus meals within your radius in real time.',
    bg: colors.lightGreen,
    tint: colors.primaryGreen,
  },
  {
    icon: ShieldCheck,
    title: 'Verified Handover',
    subtitle: 'Safe, tracked collection from donors, NGOs & volunteers.',
    bg: colors.warningBg,
    tint: colors.warningText,
  },
  {
    icon: Sparkles,
    title: 'Zero Food Waste',
    subtitle: 'Turn excess meals into nourishment across Hyderabad.',
    bg: colors.mintTint,
    tint: colors.deepGreen,
  },
];

export const WelcomeScreen: React.FC<Props> = ({navigation}) => {
  const slides: BannerSlide[] = [
    {
      id: 'welcome-1',
      badge: 'Hyderabad Pilot',
      title: 'Rescue Surplus.\nNourish Lives.',
      subtitle:
        'Connect restaurants, households, NGOs, and volunteers to redistribute fresh food.',
      backgroundColor: colors.primaryGreen,
      accentColor: colors.deepGreen,
      image: require('../../../assets/images/banner_nearby.jpg'),
      icon: <Leaf size={20} color={colors.white} />,
    },
    {
      id: 'welcome-2',
      badge: 'For Donors & NGOs',
      title: 'Share Extra Meals\nIn Seconds',
      subtitle:
        'Publish surplus food listings with live pickup windows and verified handovers.',
      backgroundColor: '#1E5F74',
      accentColor: '#133B5C',
      image: require('../../../assets/images/banner_share.jpg'),
      icon: <HeartHandshake size={20} color={colors.white} />,
    },
    {
      id: 'welcome-3',
      badge: 'PostGIS Powered',
      title: 'Discover Food\nWithin Kilometers',
      subtitle:
        'Browse nearby meals on an interactive map and reserve portions instantly.',
      backgroundColor: '#9A6210',
      accentColor: '#734809',
      image: require('../../../assets/images/banner_handover.jpg'),
      icon: <MapPin size={20} color={colors.white} />,
    },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}>
        <View style={styles.brandHeader}>
          <View style={[styles.logoBadge, shadows.card]}>
            <Leaf size={22} color={colors.primaryGreen} />
          </View>
          <Text style={styles.brandName}>AharaLoop</Text>
        </View>

        <BannerCarousel slides={slides} />

        <View style={styles.highlightsSection}>
          {HIGHLIGHTS.map(item => {
            const Icon = item.icon;
            return (
              <View key={item.title} style={[styles.featureCard, shadows.card]}>
                <View style={[styles.featureIconBox, {backgroundColor: item.bg}]}>
                  <Icon size={22} color={item.tint} />
                </View>
                <View style={styles.featureText}>
                  <Text style={styles.featureTitle}>{item.title}</Text>
                  <Text style={styles.featureSub}>{item.subtitle}</Text>
                </View>
              </View>
            );
          })}
        </View>

        <View style={[styles.ctaCard, shadows.card]}>
          <PrimaryButton
            title="Get Started"
            onPress={() => navigation.navigate('Register')}
            leftIcon={<ArrowRight size={18} color={colors.white} />}
            style={styles.primaryBtn}
            testID="welcome-get-started"
          />
          <SecondaryButton
            title="I already have an account"
            onPress={() => navigation.navigate('Login')}
            testID="welcome-login"
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
    gap: spacing.lg,
  },
  brandHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm + 2,
  },
  logoBadge: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    backgroundColor: colors.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    ...typography.h2,
    color: colors.primaryGreen,
  },
  highlightsSection: {
    gap: spacing.md,
  },
  featureCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  featureIconBox: {
    width: 46,
    height: 46,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  featureText: {
    flex: 1,
  },
  featureTitle: {
    ...typography.bodyMedium,
    marginBottom: 2,
  },
  featureSub: {
    ...typography.caption,
  },
  ctaCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  primaryBtn: {
    marginBottom: spacing.md,
  },
});
