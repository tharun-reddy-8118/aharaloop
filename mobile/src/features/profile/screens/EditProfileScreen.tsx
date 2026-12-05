import React, {useState} from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {useMutation} from '@tanstack/react-query';

import {usersApi} from '../../../api/endpoints/users.api';
import {ApiError} from '../../../api/interceptors';
import {
  AppHeader,
  AppInput,
  ConfirmationModal,
  PrimaryButton,
  useFeedbackDialog,
} from '../../../components/common';
import {AppStackParamList} from '../../../navigation/AppNavigator';
import {useAuthStore} from '../../../store/authStore';
import {colors, radius, shadows, spacing, typography} from '../../../theme/tokens';

type Props = NativeStackScreenProps<AppStackParamList, 'EditProfile'>;

export const EditProfileScreen: React.FC<Props> = ({navigation}) => {
  const {user, setUser, clearSession} = useAuthStore();
  const {showDialog} = useFeedbackDialog();
  const [fullName, setFullName] = useState(user?.full_name ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmDeactivate, setConfirmDeactivate] = useState(false);

  const updateMutation = useMutation({
    mutationFn: () =>
      usersApi.updateMe({
        full_name: fullName.trim(),
        bio: bio.trim() || null,
      }),
    onSuccess: updated => {
      setUser(updated);
      showDialog({
        tone: 'success',
        badgeLabel: 'Profile Saved',
        title: 'Profile Updated!',
        message: 'Your community profile changes are saved.',
        confirmLabel: 'Done',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Update Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const passwordMutation = useMutation({
    mutationFn: () =>
      usersApi.changePassword({
        current_password: currentPassword,
        new_password: newPassword,
      }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      showDialog({
        tone: 'success',
        badgeLabel: 'Security Updated',
        title: 'Password Changed!',
        message: 'Your new password is now active.',
        confirmLabel: 'Done',
      });
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Password Update Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  const deactivateMutation = useMutation({
    mutationFn: () => usersApi.deactivateMe(),
    onSuccess: async () => {
      setConfirmDeactivate(false);
      await clearSession();
    },
    onError: err =>
      showDialog({
        tone: 'danger',
        title: 'Action Failed',
        message: (err as unknown as ApiError).message,
        confirmLabel: 'OK',
      }),
  });

  return (
    <SafeAreaView style={styles.safe}>
      <AppHeader title="Account Settings" onBack={() => navigation.goBack()} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.card, shadows.card]}>
          <Text style={styles.sectionTitle}>Profile Information</Text>
          <AppInput
            label="Full Name"
            value={fullName}
            onChangeText={setFullName}
          />
          <AppInput
            label="Bio"
            placeholder="Tell the community about you..."
            value={bio}
            onChangeText={setBio}
          />
          <PrimaryButton
            title="Save Profile"
            loading={updateMutation.isPending}
            onPress={() => updateMutation.mutate()}
          />
        </View>

        <View style={[styles.card, shadows.card]}>
          <Text style={styles.sectionTitle}>Change Password</Text>
          <AppInput
            label="Current Password"
            isPassword
            value={currentPassword}
            onChangeText={setCurrentPassword}
          />
          <AppInput
            label="New Password"
            isPassword
            value={newPassword}
            onChangeText={setNewPassword}
          />
          <PrimaryButton
            title="Update Password"
            disabled={newPassword.length < 8 || !currentPassword}
            loading={passwordMutation.isPending}
            onPress={() => passwordMutation.mutate()}
          />
        </View>

        <View style={[styles.card, shadows.card]}>
          <Text style={[styles.sectionTitle, {color: colors.danger}]}>
            Deactivate Account
          </Text>
          <Text style={styles.caption}>
            Deactivating your account signs you out and disables active access.
          </Text>
          <PrimaryButton
            title="Deactivate My Account"
            onPress={() => setConfirmDeactivate(true)}
            style={styles.dangerBtn}
          />
        </View>
      </ScrollView>

      <ConfirmationModal
        visible={confirmDeactivate}
        tone="danger"
        title="Deactivate Account?"
        message="This will deactivate your AharaLoop account and sign you out."
        confirmLabel="Deactivate"
        loading={deactivateMutation.isPending}
        onCancel={() => setConfirmDeactivate(false)}
        onConfirm={() => deactivateMutation.mutate()}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safe: {flex: 1, backgroundColor: colors.background},
  content: {padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl},
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  sectionTitle: {...typography.h3, marginBottom: spacing.md},
  caption: {...typography.caption, marginBottom: spacing.md},
  dangerBtn: {backgroundColor: colors.danger},
});

