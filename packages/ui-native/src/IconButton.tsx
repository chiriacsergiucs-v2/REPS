import type { ComponentRef, Ref } from 'react';
import { Pressable } from 'react-native';
import { Icon, type IconName } from './Icon.tsx';
import { notePress } from './modal-focus.ts';
import { MIN_TARGET } from './target.ts';
import { useTheme } from './theme.tsx';

export type IconButtonProps = {
  icon: IconName;
  /** Already translated name: the icon alone says nothing to a screen reader. */
  label: string;
  onPress: () => void;
  /** `plain` has no edge, for a row's menu; `danger` draws the icon in the error colour. */
  variant?: 'outline' | 'plain' | 'danger';
  disabled?: boolean;
  selected?: boolean;
  ref?: Ref<ComponentRef<typeof Pressable>>;
};

/** A round button with an icon only (the web's `btn--icon`). */
export function IconButton({
  icon,
  label,
  onPress,
  variant = 'outline',
  disabled = false,
  selected,
  ref,
}: IconButtonProps) {
  const theme = useTheme();
  return (
    <Pressable
      {...(ref ? { ref } : {})}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled, ...(selected === undefined ? {} : { selected }) }}
      disabled={disabled}
      onPress={(event) => {
        notePress(event);
        onPress();
      }}
      style={({ pressed }) => ({
        width: MIN_TARGET,
        height: MIN_TARGET,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radius.pill,
        borderWidth: variant === 'outline' ? 1 : 0,
        borderColor: theme.colors.controlBorder,
        backgroundColor: variant === 'outline' || pressed ? theme.colors.surface200 : 'transparent',
        opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
      })}
    >
      <Icon name={icon} color={variant === 'danger' ? theme.colors.error : theme.colors.ink} />
    </Pressable>
  );
}
