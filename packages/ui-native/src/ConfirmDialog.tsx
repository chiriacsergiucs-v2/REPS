import { Modal, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { Button } from './Button.tsx';
import { useTheme } from './theme.tsx';

export type ConfirmDialogProps = {
  open: boolean;
  /** Already translated texts. */
  title: string;
  body?: string;
  confirmLabel: string;
  cancelLabel: string;
  /** `danger` styles the confirm button as an action that takes something away. */
  tone?: 'neutral' | 'danger';
  onConfirm: () => void;
  onCancel: () => void;
};

/** A modal that asks one question with a confirm and a cancel button; the back gesture cancels. */
export function ConfirmDialog({
  open,
  title,
  body,
  confirmLabel,
  cancelLabel,
  tone = 'neutral',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const theme = useTheme();
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onCancel}>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          padding: theme.spacing.space6,
          backgroundColor: theme.colors.surface100,
        }}
      >
        <View
          accessibilityViewIsModal
          style={{
            gap: theme.spacing.space4,
            padding: theme.spacing.space6,
            borderRadius: theme.radius.lg,
            borderWidth: 1,
            borderColor: theme.colors.cardBorder,
            backgroundColor: theme.colors.surface200,
          }}
        >
          <AppText variant="body">{title}</AppText>
          {body ? <AppText color="muted">{body}</AppText> : null}
          <Button label={confirmLabel} variant={tone === 'danger' ? 'danger' : 'primary'} onPress={onConfirm} />
          <Button label={cancelLabel} variant="secondary" onPress={onCancel} />
        </View>
      </View>
    </Modal>
  );
}
