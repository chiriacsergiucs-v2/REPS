import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { Icon } from './Icon.tsx';
import { ErrorCaption } from './ErrorCaption.tsx';
import { useTheme } from './theme.tsx';
import { MIN_TARGET } from './target.ts';

export type CheckboxProps = {
  /** Already translated label; it is also the accessibility label. */
  label: string;
  /** Already translated name for screen readers, when the visible label does not say which group it belongs to. */
  accessibilityLabel?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Already translated error text; shown under the box when set. */
  errorText?: string;
  /** Already translated help; shown under the box and read with it. */
  hint?: string;
  disabled?: boolean;
  /** The box itself, for moving screen-reader focus to it. */
  ref?: ComponentProps<typeof Pressable>['ref'];
};

/** A labelled box the person ticks; the state is read out by screen readers, never colour alone. */
export function Checkbox({
  label,
  accessibilityLabel = label,
  checked,
  onChange,
  errorText,
  hint,
  disabled = false,
  ref,
}: CheckboxProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <Pressable
        {...(ref ? { ref } : {})}
        accessibilityRole="checkbox"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={[errorText, hint].filter(Boolean).join(' ') || undefined}
        accessibilityState={{ checked, disabled }}
        disabled={disabled}
        onPress={() => onChange(!checked)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: MIN_TARGET,
          gap: theme.spacing.space2,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        })}
      >
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 6,
            borderWidth: 1,
            borderColor: errorText ? theme.colors.error : checked ? theme.colors.focus : theme.colors.controlBorder,
            backgroundColor: checked ? theme.colors.brand : theme.colors.surface200,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {checked ? <Icon name="check" color={theme.colors.brandInk} /> : null}
        </View>
        <View style={{ flex: 1 }}>
          <AppText>{label}</AppText>
        </View>
      </Pressable>
      {hint ? <AppText color="muted">{hint}</AppText> : null}
      {errorText ? <ErrorCaption text={errorText} /> : null}
    </View>
  );
}
