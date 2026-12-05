import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {Modal, StyleSheet, Text, View} from 'react-native';
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  Sparkles,
} from 'lucide-react-native';

import {colors, radius, shadows, spacing, typography} from '../../theme/tokens';
import {PrimaryButton} from './PrimaryButton';
import {SecondaryButton} from './SecondaryButton';
import {StatusBadge} from './StatusBadge';

export type FeedbackTone = 'success' | 'warning' | 'danger' | 'info';

export interface FeedbackDialogOptions {
  title: string;
  message: string;
  badgeLabel?: string;
  tone?: FeedbackTone;
  confirmLabel?: string;
  secondaryLabel?: string;
  onConfirm?: () => void;
  onSecondary?: () => void;
}

interface FeedbackContextValue {
  showDialog: (options: FeedbackDialogOptions) => void;
  hideDialog: () => void;
}

const FeedbackContext = createContext<FeedbackContextValue | null>(null);

let globalShowDialog: ((options: FeedbackDialogOptions) => void) | null = null;

export function showFeedbackDialog(options: FeedbackDialogOptions): void {
  globalShowDialog?.(options);
}

const TONE_META: Record<
  FeedbackTone,
  {
    ringBg: string;
    iconColor: string;
    badgeTone: 'success' | 'warning' | 'danger' | 'neutral';
    Icon: typeof CheckCircle2;
  }
> = {
  success: {
    ringBg: colors.lightGreen,
    iconColor: colors.primaryGreen,
    badgeTone: 'success',
    Icon: CheckCircle2,
  },
  warning: {
    ringBg: colors.warningBg,
    iconColor: colors.warningText,
    badgeTone: 'warning',
    Icon: Sparkles,
  },
  danger: {
    ringBg: colors.dangerBg,
    iconColor: colors.danger,
    badgeTone: 'danger',
    Icon: AlertTriangle,
  },
  info: {
    ringBg: colors.creamSurface,
    iconColor: colors.deepGreen,
    badgeTone: 'neutral',
    Icon: Info,
  },
};

export const FeedbackProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [dialog, setDialog] = useState<FeedbackDialogOptions | null>(null);
  const dialogRef = useRef<FeedbackDialogOptions | null>(null);
  dialogRef.current = dialog;

  const hideDialog = useCallback(() => {
    setDialog(null);
  }, []);

  const showDialog = useCallback((options: FeedbackDialogOptions) => {
    setDialog(options);
  }, []);

  useEffect(() => {
    globalShowDialog = showDialog;
    return () => {
      if (globalShowDialog === showDialog) {
        globalShowDialog = null;
      }
    };
  }, [showDialog]);

  const tone = dialog?.tone ?? 'info';
  const meta = TONE_META[tone];
  const Icon = meta.Icon;

  const handleConfirm = () => {
    const cb = dialogRef.current?.onConfirm;
    setDialog(null);
    cb?.();
  };

  const handleSecondary = () => {
    const cb = dialogRef.current?.onSecondary;
    setDialog(null);
    cb?.();
  };

  return (
    <FeedbackContext.Provider value={{showDialog, hideDialog}}>
      {children}
      {dialog ? (
        <Modal
          transparent
          visible
          animationType="fade"
          onRequestClose={hideDialog}>
          <View style={styles.backdrop}>
            <View style={[styles.card, shadows.elevated]}>
              <View style={[styles.iconRing, {backgroundColor: meta.ringBg}]}>
                <Icon size={30} color={meta.iconColor} />
              </View>

              {dialog.badgeLabel ? (
                <View style={styles.badgeWrap}>
                  <StatusBadge label={dialog.badgeLabel} tone={meta.badgeTone} />
                </View>
              ) : null}

              <Text style={styles.title}>{dialog.title}</Text>
              <Text style={styles.message}>{dialog.message}</Text>

              <View
                style={[
                  styles.actions,
                  dialog.secondaryLabel ? styles.actionsStacked : undefined,
                ]}>
                <PrimaryButton
                  title={dialog.confirmLabel ?? 'Done'}
                  onPress={handleConfirm}
                  style={
                    tone === 'danger' ? styles.dangerPrimary : undefined
                  }
                />
                {dialog.secondaryLabel ? (
                  <SecondaryButton
                    title={dialog.secondaryLabel}
                    onPress={handleSecondary}
                  />
                ) : null}
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </FeedbackContext.Provider>
  );
};

export function useFeedbackDialog(): FeedbackContextValue {
  const ctx = useContext(FeedbackContext);
  if (!ctx) {
    throw new Error('useFeedbackDialog must be used inside FeedbackProvider');
  }
  return ctx;
}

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
    width: 64,
    height: 64,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.md,
  },
  badgeWrap: {
    marginBottom: spacing.sm,
  },
  title: {
    ...typography.h3,
    textAlign: 'center',
    marginBottom: spacing.xs + 2,
  },
  message: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  actions: {
    width: '100%',
  },
  actionsStacked: {
    gap: spacing.sm + 2,
  },
  dangerPrimary: {
    backgroundColor: colors.danger,
  },
});

