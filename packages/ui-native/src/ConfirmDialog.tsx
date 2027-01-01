import { useContext } from 'react';
import { Modal, ScrollView, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { AppText } from './AppText.tsx';
import { Button } from './Button.tsx';
import { useModalFocus } from './modal-focus.ts';
import { Surface } from './Surface.tsx';
import { SCRIM, useTheme } from './theme.tsx';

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
  const insets = useContext(SafeAreaInsetsContext);
  const { titleRef, focusTitle } = useModalFocus(open);
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onCancel} onShow={focusTitle}>
      <View
        style={{
          flex: 1,
          justifyContent: 'center',
          paddingVertical: theme.spacing.space6,
          // The status bar of an iPhone Duo can stand on one side, so each side has its own inset.
          paddingLeft: theme.spacing.space6 + (insets?.left ?? 0),
          paddingRight: theme.spacing.space6 + (insets?.right ?? 0),
          backgroundColor: SCRIM,
        }}
      >
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={onCancel}
          style={{
            width: '100%',
            maxWidth: 360,
            maxHeight: '100%',
            alignSelf: 'center',
            backgroundColor: theme.colors.surface100,
            borderRadius: theme.radius.lg,
          }}
        >
          <Surface style={{ flexShrink: 1 }}>
            <ScrollView
              style={{ flexGrow: 0 }}
              contentContainerStyle={{ gap: theme.spacing.space4, padding: theme.spacing.space6 }}
            >
              <AppText ref={titleRef} accessibilityRole="header" variant="body" size={20} align="center">
                {title}
              </AppText>
              {body ? (
                <AppText color="muted" align="center">
                  {body}
                </AppText>
              ) : null}
              <Button
                label={confirmLabel}
                variant={tone === 'danger' ? 'destructive' : 'primary'}
                onPress={onConfirm}
              />
              <Button label={cancelLabel} variant="secondary" onPress={onCancel} />
            </ScrollView>
          </Surface>
        </View>
      </View>
    </Modal>
  );
}
