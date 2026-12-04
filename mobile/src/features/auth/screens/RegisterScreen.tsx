import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Controller, useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {
  Bike,
  Check,
  HeartHandshake,
  Lock,
  Mail,
  Phone,
  User as UserIcon,
  Utensils,
} from 'lucide-react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';

import {authApi} from '../../../api/endpoints/auth.api';
import {ApiError} from '../../../api/interceptors';
import {AppHeader, AppInput, PrimaryButton} from '../../../components/common';
import {AuthStackParamList} from '../../../navigation/AuthNavigator';
import {useAuthStore} from '../../../store/authStore';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';
import {Capability} from '../../../types/models';

const registerSchema = z
  .object({
    full_name: z
      .string()
      .trim()
      .min(3, 'Full name must be at least 3 characters')
      .max(50),
    email: z.string().trim().email('Enter a valid email address'),
    phone: z.string().trim().min(10, 'Enter a valid phone number').max(20),
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(128),
    confirmPassword: z.string().min(8, 'Please confirm your password'),
  })
  .refine(data => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type RegisterFormValues = z.infer<typeof registerSchema>;
type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

const CAPABILITY_OPTIONS: Array<{
  label: string;
  capability: Capability;
  hint: string;
  icon: typeof Utensils;
}> = [
  {
    label: 'Receive Food',
    capability: 'CAN_RESERVE',
    hint: 'Discover & reserve neighbourhood surplus meals',
    icon: Utensils,
  },
  {
    label: 'Share Surplus',
    capability: 'CAN_DONATE',
    hint: 'List untouched extra meals, rations & produce',
    icon: HeartHandshake,
  },
  {
    label: 'Volunteer',
    capability: 'CAN_VOLUNTEER',
    hint: 'Assist community pickups & NGO deliveries',
    icon: Bike,
  },
];

export const RegisterScreen: React.FC<Props> = ({navigation}) => {
  const setSession = useAuthStore(s => s.setSession);
  const [selectedCaps, setSelectedCaps] = useState<Capability[]>([
    'CAN_RESERVE',
    'CAN_DONATE',
  ]);
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: {errors},
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
    },
  });

  const toggleCapability = (cap: Capability) => {
    setSelectedCaps(prev => {
      if (prev.includes(cap)) {
        if (prev.length === 1) {
          setApiError('Select at least one capability for your account.');
          return prev;
        }
        setApiError(null);
        return prev.filter(item => item !== cap);
      }
      setApiError(null);
      return [...prev, cap];
    });
  };

  const onSubmit = async (values: RegisterFormValues) => {
    if (!acceptedTerms) {
      setApiError('Please accept the Terms and Privacy Policy to continue.');
      return;
    }
    setApiError(null);
    setSubmitting(true);
    try {
      await authApi.register({
        full_name: values.full_name,
        email: values.email,
        phone: values.phone,
        password: values.password,
        capabilities: selectedCaps,
      });
      const loginRes = await authApi.login({
        email_or_phone: values.email,
        password: values.password,
      });
      await setSession(loginRes.access_token, loginRes.user);
    } catch (err) {
      const e = err as ApiError;
      setApiError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader title="Create Account" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.banner}>
            <Text style={styles.heading}>One Account. Every Way to Help.</Text>
            <Text style={styles.sub}>
              Pick everything you would like to do — you can donate, reserve, or
              volunteer anytime from this same account.
            </Text>
          </View>

          <View style={styles.roleGroup}>
            {CAPABILITY_OPTIONS.map(opt => {
              const active = selectedCaps.includes(opt.capability);
              const Icon = opt.icon;
              return (
                <Pressable
                  key={opt.capability}
                  onPress={() => toggleCapability(opt.capability)}
                  accessibilityRole="checkbox"
                  accessibilityState={{checked: active}}
                  android_ripple={{color: colors.mintTint}}
                  style={[styles.roleCard, shadows.card, active && styles.roleCardActive]}>
                  <View
                    style={[
                      styles.roleIconBox,
                      active && styles.roleIconBoxActive,
                    ]}>
                    <Icon
                      size={20}
                      color={active ? colors.white : colors.primaryGreen}
                    />
                  </View>
                  <View style={styles.roleText}>
                    <Text
                      style={[
                        styles.roleLabel,
                        active && styles.roleLabelActive,
                      ]}>
                      {opt.label}
                    </Text>
                    <Text style={styles.roleHint}>{opt.hint}</Text>
                  </View>
                  <View
                    style={[
                      styles.multiCheck,
                      active && styles.multiCheckActive,
                    ]}>
                    {active ? <Check size={14} color={colors.white} /> : null}
                  </View>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.formCard, shadows.card]}>
            {apiError ? <Text style={styles.apiError}>{apiError}</Text> : null}

            <Controller
              control={control}
              name="full_name"
              render={({field: {onChange, onBlur, value}}) => (
                <AppInput
                  label="Full Name"
                  placeholder="Priya Sharma"
                  leftIcon={<UserIcon size={18} color={colors.textSecondary} />}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.full_name?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="email"
              render={({field: {onChange, onBlur, value}}) => (
                <AppInput
                  label="Email Address"
                  placeholder="priya@example.com"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  leftIcon={<Mail size={18} color={colors.textSecondary} />}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.email?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="phone"
              render={({field: {onChange, onBlur, value}}) => (
                <AppInput
                  label="Phone Number"
                  placeholder="+919876543210"
                  keyboardType="phone-pad"
                  leftIcon={<Phone size={18} color={colors.textSecondary} />}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.phone?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({field: {onChange, onBlur, value}}) => (
                <AppInput
                  label="Password"
                  placeholder="Minimum 8 characters"
                  isPassword
                  leftIcon={<Lock size={18} color={colors.textSecondary} />}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.password?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="confirmPassword"
              render={({field: {onChange, onBlur, value}}) => (
                <AppInput
                  label="Confirm Password"
                  placeholder="Re-enter password"
                  isPassword
                  leftIcon={<Lock size={18} color={colors.textSecondary} />}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.confirmPassword?.message}
                />
              )}
            />

            <Pressable
              onPress={() => setAcceptedTerms(prev => !prev)}
              style={styles.termsRow}>
              <View
                style={[styles.checkbox, acceptedTerms && styles.checkboxChecked]}>
                {acceptedTerms ? <Check size={14} color={colors.white} /> : null}
              </View>
              <Text style={styles.termsText}>
                I accept the AharaLoop Terms of Service and Privacy Policy.
              </Text>
            </Pressable>

            <PrimaryButton
              title="Create Account"
              onPress={handleSubmit(onSubmit)}
              loading={submitting}
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  flex: {flex: 1},
  content: {padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl},
  banner: {
    backgroundColor: colors.lightGreen,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.mintTint,
  },
  heading: {...typography.h2, color: colors.deepGreen, marginBottom: spacing.xs},
  sub: {...typography.body, color: colors.textSecondary},
  roleGroup: {gap: spacing.sm},
  roleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: spacing.md,
    overflow: 'hidden',
  },
  roleCardActive: {
    backgroundColor: colors.lightGreen,
    borderColor: colors.primaryGreen,
  },
  roleIconBox: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    backgroundColor: colors.lightGreen,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  roleIconBoxActive: {
    backgroundColor: colors.primaryGreen,
  },
  roleText: {flex: 1},
  roleLabel: {...typography.bodyMedium},
  roleLabelActive: {color: colors.deepGreen},
  roleHint: {...typography.caption, marginTop: 2},
  multiCheck: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.sm,
  },
  multiCheckActive: {
    backgroundColor: colors.primaryGreen,
    borderColor: colors.primaryGreen,
  },
  formCard: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  apiError: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.sm,
    marginBottom: spacing.lg,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xl,
    minHeight: 44,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: colors.primaryGreen,
    marginRight: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: colors.primaryGreen,
  },
  termsText: {
    ...typography.caption,
    flex: 1,
  },
});
