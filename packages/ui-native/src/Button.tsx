import type { ComponentRef, Ref } from 'react';
import { Pressable } from 'react-native';
import { AppText } from './AppText.tsx';
import { Icon, type IconName } from './Icon.tsx';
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
   * `danger` is an outline with an accent edge and ink text (accent is not for body text, Task 818), for an
   * action that takes something away.
   */
  variant?: 'primary' | 'secondary' | 'danger';
  /** An icon before the label. */
  icon?: IconName;
  disabled?: boolean;
  /** The current choice among sibling buttons: announced as selected and marked with a check, not colour alone. */
  selected?: boolean;
  /** The pressable itself, for a screen that moves screen-reader focus to it. */
  ref?: Ref<ButtonElement>;
};

/** A pill button: primary is the brand fill with its ink text, secondary is an outline. */
export function Button({
  label,
  onPress,
  accessibilityLabel = label,
  variant = 'primary',
  icon,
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
        gap: theme.spacing.space2,
        justifyContent: 'center',
        minHeight: primary ? MIN_TARGET + theme.spacing.space1 : MIN_TARGET,
        paddingVertical: theme.spacing.space2,
        paddingHorizontal: theme.spacing.space6,
        borderRadius: theme.radius.pill,
        // A danger action keeps a colour cue with a thicker accent border, its label in ink (Task 818).
        borderWidth: primary ? 0 : variant === 'danger' ? 2 : 1,
        borderColor: variant === 'danger' ? theme.colors.accent : theme.colors.controlBorder,
        backgroundColor: primary ? theme.colors.brand : pressed ? theme.colors.surface200 : 'transparent',
        opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
      })}
    >
      {selected || icon ? (
        <Icon name={selected ? 'check' : (icon ?? 'check')} color={theme.colors[primary ? 'brandInk' : 'ink']} />
      ) : null}
      <AppText color={primary ? 'brandInk' : 'ink'} weight={primary ? '700' : '600'} align="center" shrink>
        {label}
      </AppText>
    </Pressable>
  );
}
