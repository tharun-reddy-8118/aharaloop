import React from 'react';
import {Modal, StyleSheet, Text, View} from 'react-native';
import {AlertTriangle, ShieldQuestion} from 'lucide-react-native';

import {colors, radius, shadows, spacing, typography} from '../../theme/tokens';
import {PrimaryButton} from './PrimaryButton';
import {SecondaryButton} from './SecondaryButton';

interface ConfirmationModalProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'primary' | 'danger';
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  visible,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'primary',
  loading = false,
  onConfirm,
  onCancel,
}) => {
  const isDanger = tone === 'danger';

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={[styles.card, shadows.elevated]}>
          <View
            style={[
              styles.iconRing,
              {backgroundColor: isDanger ? colors.dangerBg : colors.lightGreen},
            ]}>
            {isDanger ? (
              <AlertTriangle size={28} color={colors.danger} />
            ) : (
              <ShieldQuestion size={28} color={colors.primaryGreen} />
            )}
          </View>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          <View style={styles.actions}>
            <SecondaryButton
              title={cancelLabel}
              onPress={onCancel}
              style={styles.actionBtn}
            />
            <PrimaryButton
              title={confirmLabel}
              onPress={onConfirm}
              loading={loading}
              style={
                isDanger
                  ? {...styles.actionBtn, backgroundColor: colors.danger}
                  : styles.actionBtn
              }
            />
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.xl,
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
  },
  iconRing: {
    width: 60,
    height: 60,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  title: {
    ...typography.h3,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  actions: {
    flexDirection: 'row',
    width: '100%',
    gap: spacing.md,
  },
  actionBtn: {
    flex: 1,
  },
});
