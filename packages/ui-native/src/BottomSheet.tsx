import type { ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { KitStateView, READY, type KitState } from './KitState.tsx';
import { Surface } from './Surface.tsx';
import { useTheme } from './theme.tsx';

export type BottomSheetProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  state?: KitState;
  disabled?: boolean;
};

/**
 * CMP-221 BottomSheet (Task 754): a modal sheet that slides up from the bottom; the back gesture and a tap outside close
 * it. The same props as the web kit, which builds it on Dialog.
 */
export function BottomSheet({
  open,
  title,
  onClose,
  children,
  footer,
  state = READY,
  disabled = false,
}: BottomSheetProps) {
  const theme = useTheme();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessible={false}
          onPress={onClose}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
        />
        <View accessibilityViewIsModal>
          <Surface style={{ gap: theme.spacing.space4, padding: theme.spacing.space6 }}>
            <AppText accessibilityRole="header" variant="body">
              {title}
            </AppText>
            <View
              accessibilityState={{ disabled, busy: state.kind === 'loading' }}
              pointerEvents={disabled ? 'none' : 'auto'}
              style={{ gap: theme.spacing.space2, opacity: disabled ? 0.55 : 1 }}
            >
              {state.kind === 'ready' ? children : <KitStateView state={state} />}
            </View>
            {footer}
          </Surface>
        </View>
      </View>
    </Modal>
  );
}
