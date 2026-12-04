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
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {CheckCircle2, KeyRound, Mail, RefreshCw} from 'lucide-react-native';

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

type Props = NativeStackScreenProps<AuthStackParamList, 'ActivateAccount'>;

export const ActivateAccountScreen: React.FC<Props> = ({navigation, route}) => {
  const setSession = useAuthStore(s => s.setSession);
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [code, setCode] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);

  const handleVerifyCode = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCode = code.trim();
    if (!cleanEmail.includes('@')) {
      setErrorMsg('Enter your registered email address.');
      return;
    }
    if (!/^\d{6}$/.test(cleanCode)) {
      setErrorMsg('Enter the 6-digit activation code from your email.');
      return;
    }

    setErrorMsg(null);
    setInfoMsg(null);
    setVerifying(true);
    try {
      const res = await authApi.verifyCode({
        email: cleanEmail,
        code: cleanCode,
      });
      await setSession(res.access_token, res.user);
    } catch (err) {
      const e = err as ApiError;
      setErrorMsg(e.message);
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail.includes('@')) {
      setErrorMsg('Enter your registered email address first.');
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);
    setResending(true);
    try {
      const res = await authApi.resendVerification({email: cleanEmail});
      setInfoMsg(res.detail);
    } catch (err) {
      const e = err as ApiError;
      setErrorMsg(e.message);
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader
        title="Activate Account"
        onBack={() => navigation.navigate('Login')}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          <View style={styles.banner}>
            <Text style={styles.heading}>Check your Gmail inbox</Text>
            <Text style={styles.sub}>
              We sent an activation link and a 6-digit code to{' '}
              {email ? email : 'your email'}. Tap the link in your email or
              enter the 6-digit code below to unlock AharaLoop.
            </Text>
          </View>

          <View style={[styles.card, shadows.card]}>
            {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
            {infoMsg ? <Text style={styles.infoText}>{infoMsg}</Text> : null}

            <AppInput
              label="Registered Email"
              placeholder="you@gmail.com"
              keyboardType="email-address"
              autoCapitalize="none"
              leftIcon={<Mail size={18} color={colors.textSecondary} />}
              value={email}
              onChangeText={setEmail}
            />

            <AppInput
              label="6-Digit Activation Code"
              placeholder="123456"
              keyboardType="number-pad"
              maxLength={6}
              leftIcon={<KeyRound size={18} color={colors.textSecondary} />}
              value={code}
              onChangeText={text => setCode(text.replace(/[^0-9]/g, ''))}
            />

            <PrimaryButton
              title="Activate & Enter App"
              onPress={handleVerifyCode}
              loading={verifying}
              leftIcon={<CheckCircle2 size={18} color={colors.white} />}
              style={styles.primaryBtn}
            />

            <SecondaryButton
              title={resending ? 'Sending Email...' : 'Resend Activation Email'}
              onPress={handleResend}
              disabled={resending}
              leftIcon={<RefreshCw size={16} color={colors.primaryGreen} />}
              style={styles.secondaryBtn}
            />

            <SecondaryButton
              title="I Already Clicked the Email Link — Sign In"
              onPress={() => navigation.navigate('Login')}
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
  heading: {...typography.h2, color: colors.deepGreen, marginBottom: spacing.xs},
  sub: {...typography.body, color: colors.textSecondary},
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  errorText: {
    ...typography.body,
    color: colors.danger,
    backgroundColor: colors.dangerBg,
    padding: spacing.md,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
  },
  infoText: {
    ...typography.body,
    color: colors.deepGreen,
    backgroundColor: colors.lightGreen,
    padding: spacing.md,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
  },
  primaryBtn: {marginTop: spacing.xs, marginBottom: spacing.md},
  secondaryBtn: {marginBottom: spacing.md},
});
