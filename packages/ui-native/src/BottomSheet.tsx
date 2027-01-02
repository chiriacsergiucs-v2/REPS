import { useContext, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useReduceMotion } from './a11y.ts';
import { AppText } from './AppText.tsx';
import { KitStateView, READY, type KitState } from './KitState.tsx';
import { useModalFocus } from './modal-focus.ts';
import { Surface } from './Surface.tsx';
import { SCRIM, useTheme } from './theme.tsx';

export type BottomSheetProps = {
  open: boolean;
  title: string;
  /** Decoration above the title; with it the sheet shows its handle and centres the title. */
  media?: ReactNode;
  onClose: () => void;
  children?: ReactNode;
  footer?: ReactNode;
  state?: KitState;
  disabled?: boolean;
  /** `false` while the sheet holds typed input not yet saved: a tap outside then keeps it open. */
  closeOnBackdrop?: boolean;
  /** iOS only: called once the sheet is gone, when another modal or an alert may be presented. */
  onDismiss?: () => void;
  /** For a sheet that replaces its content in place (steps): a new value starts the content at the top. */
  contentKey?: string | number;
};

/**
 * CMP-221 BottomSheet (Task 754): a modal sheet that slides up from the bottom; the back gesture and a tap outside close
 * it. The same props as the web kit, which builds it on Dialog.
 */
export function BottomSheet({
  open,
  title,
  media,
  onClose,
  children,
  footer,
  state = READY,
  disabled = false,
  closeOnBackdrop = true,
  onDismiss,
  contentKey,
}: BottomSheetProps) {
  const theme = useTheme();
  const reduceMotion = useReduceMotion();
  const { titleRef, focusTitle } = useModalFocus(open);
  const insets = useContext(SafeAreaInsetsContext);
  const bottom = insets?.bottom ?? 0;
  // The status bar of an iPhone Duo can stand on one side, so each side has its own inset.
  const sides = {
    paddingLeft: theme.spacing.space6 + (insets?.left ?? 0),
    paddingRight: theme.spacing.space6 + (insets?.right ?? 0),
  };
  return (
    <Modal
      visible={open}
      transparent
      animationType={reduceMotion ? 'fade' : 'slide'}
      onRequestClose={onClose}
      onShow={focusTitle}
      onDismiss={onDismiss}
    >
      {/* A modal gets no keyboard inset of its own, so the sheet is lifted by the keyboard's overlap on both platforms. */}
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1, justifyContent: 'flex-end' }}>
        <Pressable
          accessible={false}
          onPress={closeOnBackdrop ? onClose : undefined}
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: SCRIM }}
        />
        {/* An opaque base under the glass surface keeps the page from showing through the sheet. */}
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          style={{
            maxHeight: '90%',
            flexShrink: 1,
            backgroundColor: theme.colors.surface100,
            borderRadius: theme.radius.lg,
          }}
        >
          <Surface style={{ flexShrink: 1 }}>
            <ScrollView
              key={contentKey}
              style={{ flexGrow: 0 }}
              contentContainerStyle={{
                gap: theme.spacing.space4,
                ...sides,
                paddingTop: theme.spacing.space6,
                // With a footer the bottom inset is the footer's.
                paddingBottom: footer ? theme.spacing.space4 : theme.spacing.space6 + bottom,
              }}
              keyboardShouldPersistTaps="handled"
              // The sheet is lifted as a whole; the native inset would count the keyboard a second time.
              automaticallyAdjustKeyboardInsets={false}
            >
              {media ? (
                <View style={{ alignItems: 'center', gap: theme.spacing.space4 }}>
                  <View
                    style={{
                      width: 48,
                      height: 5,
                      borderRadius: theme.radius.pill,
                      backgroundColor: theme.colors.cardBorder,
                    }}
                  />
                  {media}
                </View>
              ) : null}
              <AppText
                ref={titleRef}
                accessibilityRole="header"
                variant={media ? 'title' : 'body'}
                {...(media ? { align: 'center' as const } : {})}
              >
                {title}
              </AppText>
              <View
                pointerEvents={disabled ? 'none' : 'auto'}
                style={{ gap: theme.spacing.space2, opacity: disabled ? 0.55 : 1 }}
              >
                {state.kind === 'ready' ? children : <KitStateView state={state} />}
              </View>
            </ScrollView>
            {/* Outside the scroll, so the actions stay on screen however long the content is. */}
            {footer ? (
              <View
                style={{
                  gap: theme.spacing.space4,
                  ...sides,
                  paddingTop: theme.spacing.space2,
                  paddingBottom: theme.spacing.space6 + bottom,
                }}
              >
                {footer}
              </View>
            ) : null}
          </Surface>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
