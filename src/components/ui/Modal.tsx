import type { ReactNode } from 'react';
import { Modal as RNModal, Pressable, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';

import { useTheme } from '@/theme';
import type { IconName } from '@/types';

import { Button } from './Button';
import { Icon } from './Icon';
import { Text } from './Text';

interface ModalProps {
  visible: boolean;
  onClose?: () => void;
  children: ReactNode;
  /** When false the scrim does not dismiss (used for blocking progress states). */
  dismissable?: boolean;
  testID?: string;
}

/** Centered dialog surface. */
export function Modal({ visible, onClose, children, dismissable = true, testID }: ModalProps) {
  const t = useTheme();
  return (
    <RNModal visible={visible} transparent animationType="fade" onRequestClose={dismissable ? onClose : undefined} statusBarTranslucent>
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: t.spacing.xxl }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Dismiss dialog"
          disabled={!dismissable}
          onPress={onClose}
          style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, backgroundColor: t.colors.overlay }}
        />
        <Animated.View
          testID={testID}
          entering={ZoomIn.duration(t.motion.base)}
          accessibilityViewIsModal
          style={{
            width: '100%',
            maxWidth: t.sizes.maxContentWidth - t.spacing.huge * 2,
            backgroundColor: t.colors.background,
            borderRadius: t.radius.xl,
            padding: t.spacing.xxl,
            gap: t.spacing.md,
            boxShadow: t.elevation.lg,
          }}
        >
          {children}
        </Animated.View>
      </View>
    </RNModal>
  );
}

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  icon?: IconName;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({ visible, title, message, confirmLabel, cancelLabel = 'Cancel', destructive, loading, icon, onConfirm, onCancel }: ConfirmDialogProps) {
  const t = useTheme();
  return (
    <Modal visible={visible} onClose={onCancel} dismissable={!loading} testID="confirm-dialog">
      {icon ? <Icon name={icon} size="xl" color={destructive ? 'danger' : 'primary'} /> : null}
      <Text variant="h2" accessibilityRole="header">
        {title}
      </Text>
      <Text color="textMuted">{message}</Text>
      <View style={{ flexDirection: 'row', gap: t.spacing.md, marginTop: t.spacing.sm }}>
        <Button label={cancelLabel} variant="outline" onPress={onCancel} flex={1} disabled={loading} />
        <Button label={confirmLabel} variant={destructive ? 'danger' : 'primary'} onPress={onConfirm} flex={1} loading={loading} testID="confirm-dialog-confirm" />
      </View>
    </Modal>
  );
}
