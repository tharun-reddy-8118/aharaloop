import React, {useMemo, useState} from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {useQuery} from '@tanstack/react-query';
import {
  Bell,
  Bike,
  Building2,
  CheckCircle2,
  ChevronRight,
  HeartHandshake,
  LogOut,
  Mail,
  Pencil,
  Phone,
  Settings,
  Shield,
  Sparkles,
  Utensils,
} from 'lucide-react-native';

import {handoversApi} from '../../../api/endpoints/handovers.api';
import {listingsApi} from '../../../api/endpoints/listings.api';
import {notificationsApi} from '../../../api/endpoints/notifications.api';
import {reservationsApi} from '../../../api/endpoints/reservations.api';
import {usersApi} from '../../../api/endpoints/users.api';
import {ApiError} from '../../../api/interceptors';
import {
  ConfirmationModal,
  PrimaryButton,
  StatusBadge,
  useFeedbackDialog,
} from '../../../components/common';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {useAuthStore} from '../../../store/authStore';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';
import {Capability} from '../../../types/models';

type Nav = NativeStackNavigationProp<AppStackParamList>;

const SELF_SERVICE_TOGGLES: Array<{
  capability: Capability;
  title: string;
  subtitle: string;
  icon: typeof Utensils;
}> = [
  {
    capability: 'CAN_RESERVE',
    title: 'Receive & Claim Surplus',
    subtitle: 'Discover and reserve nearby shared food',
    icon: Utensils,
  },
  {
    capability: 'CAN_DONATE',
    title: 'Share Surplus Food',
    subtitle: 'Publish meals, produce & manage donor pickups',
    icon: HeartHandshake,
  },
  {
    capability: 'CAN_VOLUNTEER',
    title: 'Volunteer Deliveries',
    subtitle: 'Assist NGOs and neighbours with pickups',
    icon: Bike,
  },
];

export const ProfileScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const {showDialog} = useFeedbackDialog();
  const {user, capabilities, setUser, clearSession} = useAuthStore();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [updatingCap, setUpdatingCap] = useState<Capability | null>(null);

  const canDonate = capabilities.includes('CAN_DONATE');

  const resQuery = useQuery({
    queryKey: ['my-reservations'],
    queryFn: () => reservationsApi.getMyReservations(0, 30),
    staleTime: 30_000,
  });

  const hoQuery = useQuery({
    queryKey: ['my-handovers'],
    queryFn: () => handoversApi.getMyHandovers(0, 30),
    staleTime: 30_000,
  });

  const listingsQuery = useQuery({
    queryKey: ['my-listings'],
    queryFn: () => listingsApi.getMyListings(0, 30),
    enabled: canDonate,
    staleTime: 30_000,
  });

  const unreadQuery = useQuery({
    queryKey: ['unread-notifications'],
    queryFn: () => notificationsApi.getUnreadCount(),
    staleTime: 30_000,
  });

  const claimsCount = useMemo(
    () =>
      (resQuery.data ?? []).filter(
        r => r.status !== 'CANCELLED' && r.status !== 'REJECTED',
      ).length,
    [resQuery.data],
  );

  const rescuesCount = useMemo(
    () => (hoQuery.data ?? []).filter(h => h.status === 'COMPLETED').length,
    [hoQuery.data],
  );

  const sharedCount = canDonate ? (listingsQuery.data ?? []).length : 0;
  const unreadCount = unreadQuery.data?.unread_count ?? 0;

  const initials = (user?.full_name ?? 'A')
    .split(' ')
    .map(p => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const links: Array<{
    label: string;
    icon: typeof Settings;
    screen: keyof AppStackParamList;
    badgeCount?: number;
  }> = [
    {label: 'Account Settings & Password', icon: Settings, screen: 'EditProfile'},
    {
      label: 'Notifications',
      icon: Bell,
      screen: 'Notifications',
      badgeCount: unreadCount > 0 ? unreadCount : undefined,
    },
    {label: 'NGO Portal', icon: Building2, screen: 'NgoPortal'},
    {label: 'Volunteer Portal', icon: Bike, screen: 'VolunteerPortal'},
  ];

  const handleToggleCapability = async (cap: Capability, enabled: boolean) => {
    const next = enabled
      ? Array.from(new Set([...capabilities, cap]))
      : capabilities.filter(c => c !== cap);

    if (next.length === 0) {
      showDialog({
        tone: 'warning',
        title: 'Keep One Capability',
        message: 'Your account needs at least one active participation role.',
        confirmLabel: 'OK',
      });
      return;
    }

    setUpdatingCap(cap);
    try {
      const updatedUser = await usersApi.updateCapabilities(next);
      setUser(updatedUser);
    } catch (err) {
      const e = err as unknown as ApiError;
      showDialog({
        tone: 'danger',
        title: 'Update Failed',
        message: e.message ?? 'Could not update capability.',
        confirmLabel: 'OK',
      });
    } finally {
      setUpdatingCap(null);
    }
  };

  const activeLabels: string[] = [];
  if (capabilities.includes('CAN_DONATE')) {
    activeLabels.push('Donor');
  }
  if (capabilities.includes('CAN_RESERVE')) {
    activeLabels.push('Recipient');
  }
  if (capabilities.includes('CAN_VOLUNTEER')) {
    activeLabels.push('Volunteer');
  }
  if (capabilities.includes('CAN_MANAGE_NGO')) {
    activeLabels.push('NGO Admin');
  }
  if (capabilities.includes('CAN_ADMINISTER_PLATFORM')) {
    activeLabels.push('Admin');
  }
  const roleSummary =
    activeLabels.length > 0
      ? activeLabels.join(' · ')
      : user?.role ?? 'RECIPIENT';

  const privilegedCaps = capabilities.filter(
    c => c === 'CAN_MANAGE_NGO' || c === 'CAN_ADMINISTER_PLATFORM',
  );

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}>
        <View style={[styles.profileHero, shadows.elevated]}>
          <Pressable
            onPress={() => navigation.navigate('EditProfile')}
            accessibilityRole="button"
            accessibilityLabel="Edit profile"
            style={styles.heroEditBtn}
            hitSlop={{top: 8, bottom: 8, left: 8, right: 8}}>
            <Pencil size={13} color={colors.deepGreen} />
            <Text style={styles.heroEditText}>Edit</Text>
          </Pressable>

          <View style={styles.avatarRing}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
          </View>

          <Text style={styles.name}>{user?.full_name}</Text>
          {user?.bio ? (
            <Text style={styles.bioText} numberOfLines={2}>
              {user.bio}
            </Text>
          ) : null}

          <View style={styles.badges}>
            <StatusBadge label={roleSummary} tone="success" />
            <StatusBadge label={user?.account_status ?? 'PENDING'} />
            {user?.is_email_verified ? (
              <View style={styles.verifiedChip}>
                <CheckCircle2 size={12} color={colors.deepGreen} />
                <Text style={styles.verifiedChipText}>Gmail Verified</Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={[styles.statsCard, shadows.card]}>
          <View style={styles.statItem}>
            <View style={[styles.statIconWrap, {backgroundColor: colors.lightGreen}]}>
              <HeartHandshake size={16} color={colors.primaryGreen} />
            </View>
            <Text style={styles.statValue}>{sharedCount}</Text>
            <Text style={styles.statLabel}>Food Shared</Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statItem}>
            <View style={[styles.statIconWrap, {backgroundColor: colors.warningBg}]}>
              <Utensils size={16} color={colors.warningText} />
            </View>
            <Text style={styles.statValue}>{claimsCount}</Text>
            <Text style={styles.statLabel}>Claims Made</Text>
          </View>

          <View style={styles.statDivider} />

          <View style={styles.statItem}>
            <View style={[styles.statIconWrap, {backgroundColor: colors.creamSurface}]}>
              <Sparkles size={16} color={colors.deepGreen} />
            </View>
            <Text style={styles.statValue}>{rescuesCount}</Text>
            <Text style={styles.statLabel}>Rescues Done</Text>
          </View>
        </View>

        <View style={[styles.card, shadows.card]}>
          <Text style={styles.sectionTitle}>Contact & Verification</Text>
          <View style={styles.infoRowBetween}>
            <View style={styles.infoLeft}>
              <Mail size={18} color={colors.primaryGreen} />
              <Text style={styles.infoText} numberOfLines={1}>
                {user?.email}
              </Text>
            </View>
            {user?.is_email_verified ? (
              <StatusBadge label="VERIFIED" tone="success" />
            ) : (
              <StatusBadge label="UNVERIFIED" tone="warning" />
            )}
          </View>
          <View style={styles.infoRowBetween}>
            <View style={styles.infoLeft}>
              <Phone size={18} color={colors.primaryGreen} />
              <Text style={styles.infoText}>{user?.phone}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.card, shadows.card]}>
          <View style={styles.capHeader}>
            <Shield size={18} color={colors.primaryGreen} />
            <View style={styles.capTitleWrap}>
              <Text style={styles.sectionTitleNoMargin}>
                Account Capabilities
              </Text>
              <Text style={styles.capSub}>
                Enable donating, receiving, or volunteering from this single
                account
              </Text>
            </View>
          </View>

          {SELF_SERVICE_TOGGLES.map(item => {
            const Icon = item.icon;
            const enabled = capabilities.includes(item.capability);
            const busy = updatingCap === item.capability;
            return (
              <View key={item.capability} style={styles.capRow}>
                <View
                  style={[
                    styles.capIconBox,
                    enabled && styles.capIconBoxActive,
                  ]}>
                  <Icon
                    size={17}
                    color={enabled ? colors.white : colors.primaryGreen}
                  />
                </View>
                <View style={styles.capTextWrap}>
                  <Text style={styles.capRowTitle}>{item.title}</Text>
                  <Text style={styles.capRowSub}>{item.subtitle}</Text>
                </View>
                <Switch
                  value={enabled}
                  disabled={busy}
                  onValueChange={val =>
                    handleToggleCapability(item.capability, val)
                  }
                  trackColor={{
                    false: colors.border,
                    true: colors.secondaryGreen,
                  }}
                  thumbColor={enabled ? colors.primaryGreen : colors.surface}
                />
              </View>
            );
          })}

          {privilegedCaps.length > 0 ? (
            <View style={styles.capList}>
              {privilegedCaps.map(cap => (
                <StatusBadge key={cap} label={cap} tone="success" />
              ))}
            </View>
          ) : null}
        </View>

        <View style={[styles.card, shadows.card]}>
          <Text style={styles.sectionTitle}>Portals & Settings</Text>
          {links.map((item, idx) => {
            const Icon = item.icon;
            const isLast = idx === links.length - 1;
            return (
              <Pressable
                key={item.screen}
                onPress={() => navigation.navigate(item.screen as never)}
                android_ripple={{color: colors.mintTint}}
                style={[styles.linkRow, isLast && styles.linkRowLast]}>
                <View style={styles.linkLeft}>
                  <Icon size={18} color={colors.primaryGreen} />
                  <Text style={styles.linkText}>{item.label}</Text>
                </View>
                <View style={styles.linkRight}>
                  {item.badgeCount ? (
                    <View style={styles.unreadPill}>
                      <Text style={styles.unreadPillText}>
                        {item.badgeCount}
                      </Text>
                    </View>
                  ) : null}
                  <ChevronRight size={18} color={colors.textSecondary} />
                </View>
              </Pressable>
            );
          })}
        </View>

        <PrimaryButton
          title="Logout"
          onPress={() => setConfirmLogout(true)}
          leftIcon={<LogOut size={18} color={colors.white} />}
          style={styles.logoutBtn}
        />
      </ScrollView>

      <ConfirmationModal
        visible={confirmLogout}
        tone="danger"
        title="Logout"
        message="Are you sure you want to sign out of AharaLoop?"
        confirmLabel="Logout"
        onCancel={() => setConfirmLogout(false)}
        onConfirm={async () => {
          setConfirmLogout(false);
          await clearSession();
        }}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  content: {padding: spacing.lg, gap: spacing.lg, paddingBottom: 112},
  profileHero: {
    backgroundColor: colors.primaryGreen,
    borderRadius: radius.xl,
    padding: spacing.xl,
    alignItems: 'center',
    position: 'relative',
  },
  heroEditBtn: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.lightGreen,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 6,
    borderRadius: radius.full,
  },
  heroEditText: {
    ...typography.caption,
    fontSize: 12,
    fontWeight: '700',
    color: colors.deepGreen,
  },
  avatarRing: {
    width: 84,
    height: 84,
    borderRadius: radius.full,
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.h1,
    color: colors.primaryGreen,
  },
  name: {
    ...typography.h2,
    color: colors.white,
    marginBottom: 4,
    textAlign: 'center',
  },
  bioText: {
    ...typography.caption,
    color: colors.lightGreen,
    textAlign: 'center',
    marginBottom: spacing.sm + 2,
    paddingHorizontal: spacing.md,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: 4,
  },
  verifiedChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.lightGreen,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  verifiedChipText: {
    ...typography.caption,
    fontWeight: '700',
    color: colors.deepGreen,
  },
  statsCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.md + 2,
    paddingHorizontal: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  statItem: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  statIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 2,
  },
  statValue: {
    ...typography.h3,
    color: colors.textPrimary,
  },
  statLabel: {
    ...typography.caption,
    fontSize: 12,
    color: colors.textSecondary,
  },
  statDivider: {
    width: 1,
    height: 44,
    backgroundColor: colors.border,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {...typography.h3, marginBottom: spacing.md},
  sectionTitleNoMargin: {...typography.h3},
  infoRowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    paddingVertical: spacing.xs + 2,
  },
  infoLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  infoText: {...typography.body, flex: 1},
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  linkRowLast: {
    borderBottomWidth: 0,
    paddingBottom: spacing.xs,
  },
  linkLeft: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  linkRight: {flexDirection: 'row', alignItems: 'center', gap: spacing.sm},
  linkText: {...typography.bodyMedium},
  unreadPill: {
    backgroundColor: colors.danger,
    borderRadius: radius.full,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadPillText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  capHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  capTitleWrap: {flex: 1},
  capSub: {...typography.caption, marginTop: 2},
  capRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.md,
  },
  capIconBox: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    backgroundColor: colors.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capIconBoxActive: {
    backgroundColor: colors.primaryGreen,
  },
  capTextWrap: {flex: 1},
  capRowTitle: {...typography.bodyMedium, fontSize: 14},
  capRowSub: {...typography.caption, fontSize: 12},
  capList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  logoutBtn: {backgroundColor: colors.danger},
});
