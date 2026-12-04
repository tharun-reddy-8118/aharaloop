import React, {useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Controller, useForm} from 'react-hook-form';
import {zodResolver} from '@hookform/resolvers/zod';
import {z} from 'zod';
import {Lock, LogIn, Mail} from 'lucide-react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';

import {authApi} from '../../../api/endpoints/auth.api';
import {ApiError} from '../../../api/interceptors';
import {
  AppHeader,
  AppInput,
  PrimaryButton,
  SecondaryButton,
} from '../../../components/common';
import {AuthStackParamList} from '../../../navigation/AuthNavigator';
import {useAuthStore} from '../../../store/authStore';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';

const loginSchema = z.object({
  email_or_phone: z.string().trim().min(3, 'Enter your email or phone number'),
  password: z.string().min(1, 'Password is required'),
});

type LoginFormValues = z.infer<typeof loginSchema>;
type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export const LoginScreen: React.FC<Props> = ({navigation}) => {
  const setSession = useAuthStore(s => s.setSession);
  const [apiError, setApiError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const {
    control,
    handleSubmit,
    getValues,
    formState: {errors},
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {email_or_phone: '', password: ''},
  });

  const needsActivation =
    apiError !== null &&
    apiError.toLowerCase().includes('not activated');

  const onSubmit = async (values: LoginFormValues) => {
    setApiError(null);
    setSubmitting(true);
    try {
      const res = await authApi.login(values);
      await setSession(res.access_token, res.user);
    } catch (err) {
      const e = err as ApiError;
      setApiError(e.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader title="Sign In" onBack={() => navigation.goBack()} />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.banner}>
            <Text style={styles.heading}>Welcome back</Text>
            <Text style={styles.sub}>
              Sign in with your email or phone to continue rescuing food.
            </Text>
          </View>

          <View style={[styles.formCard, shadows.card]}>
            {apiError ? <Text style={styles.apiError}>{apiError}</Text> : null}

            <Controller
              control={control}
              name="email_or_phone"
              render={({field: {onChange, onBlur, value}}) => (
                <AppInput
                  label="Email or Phone"
                  placeholder="you@example.com or +919876543210"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  leftIcon={<Mail size={18} color={colors.textSecondary} />}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.email_or_phone?.message}
                />
              )}
            />

            <Controller
              control={control}
              name="password"
              render={({field: {onChange, onBlur, value}}) => (
                <AppInput
                  label="Password"
                  placeholder="Enter your password"
                  isPassword
                  leftIcon={<Lock size={18} color={colors.textSecondary} />}
                  onBlur={onBlur}
                  onChangeText={onChange}
                  value={value}
                  error={errors.password?.message}
                />
              )}
            />

            <PrimaryButton
              title="Login"
              onPress={handleSubmit(onSubmit)}
              loading={submitting}
              leftIcon={<LogIn size={18} color={colors.white} />}
              style={styles.submitBtn}
            />
            {needsActivation ? (
              <SecondaryButton
                title="Activate Account via Code / Resend Email"
                onPress={() => {
                  const entered = getValues('email_or_phone').trim();
                  navigation.navigate('ActivateAccount', {
                    email: entered.includes('@') ? entered : '',
                  });
                }}
                style={styles.activateBtn}
              />
            ) : null}
            <SecondaryButton
              title="Create a new account"
              onPress={() => navigation.navigate('Register')}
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
  content: {padding: spacing.lg, gap: spacing.lg},
  banner: {
    backgroundColor: colors.lightGreen,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.mintTint,
  },
  heading: {...typography.h1, color: colors.deepGreen, marginBottom: spacing.xs},
  sub: {...typography.body, color: colors.textSecondary},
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
  submitBtn: {marginTop: spacing.xs, marginBottom: spacing.md},
  activateBtn: {marginBottom: spacing.md},
});
