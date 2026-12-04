import React, {useState} from 'react';
import {
  Alert,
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
import {
  Bell,
  Bike,
  Building2,
  ChevronRight,
  HeartHandshake,
  LogOut,
  Mail,
  Phone,
  Settings,
  Shield,
  Utensils,
} from 'lucide-react-native';

import {usersApi} from '../../../api/endpoints/users.api';
import {ApiError} from '../../../api/interceptors';
import {
  ConfirmationModal,
  PrimaryButton,
  StatusBadge,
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
  const {user, capabilities, setUser, clearSession} = useAuthStore();
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [updatingCap, setUpdatingCap] = useState<Capability | null>(null);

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
  }> = [
    {label: 'Account Settings & Password', icon: Settings, screen: 'EditProfile'},
    {label: 'Notifications', icon: Bell, screen: 'Notifications'},
    {label: 'NGO Portal', icon: Building2, screen: 'NgoPortal'},
    {label: 'Volunteer Portal', icon: Bike, screen: 'VolunteerPortal'},
  ];

  const handleToggleCapability = async (cap: Capability, enabled: boolean) => {
    const next = enabled
      ? Array.from(new Set([...capabilities, cap]))
      : capabilities.filter(c => c !== cap);

    if (next.length === 0) {
      Alert.alert(
        'Keep One Capability',
        'Your account needs at least one active participation role.',
      );
      return;
    }

    setUpdatingCap(cap);
    try {
      const updatedUser = await usersApi.updateCapabilities(next);
      setUser(updatedUser);
    } catch (err) {
      const e = err as unknown as ApiError;
      Alert.alert('Update Failed', e.message ?? 'Could not update capability.');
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
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
          <Text style={styles.name}>{user?.full_name}</Text>
          <View style={styles.badges}>
            <StatusBadge label={roleSummary} tone="success" />
            <StatusBadge label={user?.account_status ?? 'PENDING'} />
          </View>
        </View>

        <View style={[styles.card, shadows.card]}>
          <Text style={styles.sectionTitle}>Contact Details</Text>
          <View style={styles.infoRow}>
            <Mail size={18} color={colors.primaryGreen} />
            <Text style={styles.infoText}>{user?.email}</Text>
          </View>
          <View style={styles.infoRow}>
            <Phone size={18} color={colors.primaryGreen} />
            <Text style={styles.infoText}>{user?.phone}</Text>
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
                <View style={styles.capIconBox}>
                  <Icon size={17} color={colors.primaryGreen} />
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
          {links.map(item => {
            const Icon = item.icon;
            return (
              <Pressable
                key={item.screen}
                onPress={() => navigation.navigate(item.screen as never)}
                android_ripple={{color: colors.mintTint}}
                style={styles.linkRow}>
                <View style={styles.linkLeft}>
                  <Icon size={18} color={colors.primaryGreen} />
                  <Text style={styles.linkText}>{item.label}</Text>
                </View>
                <ChevronRight size={18} color={colors.textSecondary} />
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
  },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  avatarText: {
    ...typography.h1,
    color: colors.primaryGreen,
  },
  name: {
    ...typography.h2,
    color: colors.white,
    marginBottom: spacing.sm,
  },
  badges: {flexDirection: 'row', gap: spacing.sm},
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {...typography.h3, marginBottom: spacing.md},
  sectionTitleNoMargin: {...typography.h3},
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs + 2,
  },
  infoText: {...typography.body},
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  linkLeft: {flexDirection: 'row', alignItems: 'center', gap: spacing.md},
  linkText: {...typography.bodyMedium},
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
