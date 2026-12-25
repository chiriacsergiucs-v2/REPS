import type { ComponentRef, Ref } from 'react';
import { Pressable } from 'react-native';
import { AppText } from './AppText.tsx';
import { CHECK_MARK } from './marks.ts';
import { notePress } from './modal-focus.ts';
import { useTheme } from './theme.tsx';
import { MIN_TARGET } from './target.ts';

type ButtonElement = ComponentRef<typeof Pressable>;

export type ButtonProps = {
  /** Already translated label. */
  label: string;
  onPress: () => void;
  /** Already translated name for screen readers, when the visible label does not say which item it acts on. */
  accessibilityLabel?: string;
  /**
   * `danger` is a card surface with an accent hairline and ink text (accent is not for body text, Task 818), for an
   * action that takes something away.
   */
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  /** The current choice among sibling buttons: announced as selected and marked with a check, not colour alone. */
  selected?: boolean;
  /** The pressable itself, for a screen that moves screen-reader focus to it. */
  ref?: Ref<ButtonElement>;
};

/** A pill button: primary is the brand fill with its ink text, secondary is a card surface with a hairline. */
export function Button({
  label,
  onPress,
  accessibilityLabel = label,
  variant = 'primary',
  disabled = false,
  selected,
  ref,
}: ButtonProps) {
  const theme = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      {...(ref ? { ref } : {})}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, ...(selected === undefined ? {} : { selected }) }}
      disabled={disabled}
      onPress={(event) => {
        notePress(event);
        onPress();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.space1,
        justifyContent: 'center',
        minHeight: MIN_TARGET,
        paddingVertical: theme.spacing.space4,
        paddingHorizontal: theme.spacing.space6,
        borderRadius: theme.radius.pill,
        // A danger action keeps a colour cue with a thicker accent border, its label in ink (Task 818).
        borderWidth: primary ? 0 : variant === 'danger' ? 2 : 1,
        borderColor: variant === 'danger' ? theme.colors.accent : theme.colors.controlBorder,
        backgroundColor: primary ? theme.colors.brand : theme.colors.surface200,
        opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
      })}
    >
      {selected ? <AppText color={primary ? 'brandInk' : 'ink'}>{CHECK_MARK}</AppText> : null}
      <AppText color={primary ? 'brandInk' : 'ink'}>{label}</AppText>
    </Pressable>
  );
}
