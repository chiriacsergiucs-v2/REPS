import type { ComponentRef, Ref } from 'react';
import { Pressable } from 'react-native';
import { AppText } from './AppText.tsx';
import { Icon, type IconName } from './Icon.tsx';
import { notePress } from './modal-focus.ts';
import { MIN_TARGET } from './target.ts';
import { useTheme } from './theme.tsx';

export type TextButtonProps = {
  /** Already translated label. */
  label: string;
  onPress: () => void;
  accessibilityLabel?: string;
  icon?: IconName;
  /** `link` (default) is the focus colour, as the web's links; `ink` is the web's text button; `danger` the error colour. */
  tone?: 'link' | 'ink' | 'danger';
  disabled?: boolean;
  /** Set on a button that shows and hides content below it. */
  expanded?: boolean;
  ref?: Ref<ComponentRef<typeof Pressable>>;
};

/** A button drawn as text, for a secondary action or a way to another screen; full target height, no pill. */
export function TextButton({
  label,
  onPress,
  accessibilityLabel = label,
  icon,
  tone = 'link',
  disabled = false,
  expanded,
  ref,
}: TextButtonProps) {
  const theme = useTheme();
  const color = tone === 'link' ? 'focus' : tone === 'danger' ? 'error' : 'ink';
  return (
    <Pressable
      {...(ref ? { ref } : {})}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled, ...(expanded === undefined ? {} : { expanded }) }}
      disabled={disabled}
      onPress={(event) => {
        notePress(event);
        onPress();
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: theme.spacing.space1,
        minWidth: MIN_TARGET,
        minHeight: MIN_TARGET,
        opacity: disabled ? 0.4 : pressed ? 0.6 : 1,
      })}
    >
      {icon ? <Icon name={icon} color={theme.colors[color]} /> : null}
      <AppText color={color} weight="600" shrink>
        {label}
      </AppText>
    </Pressable>
  );
}

/** The one in-app "Înapoi" control (UI-D22): a chevron and the label at the top of a pushed screen. */
export function BackControl({ label, onPress }: { label: string; onPress: () => void }) {
  return <TextButton label={label} icon="chevron-left" tone="ink" onPress={onPress} />;
}
