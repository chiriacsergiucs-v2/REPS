import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { ErrorCaption } from './ErrorCaption.tsx';
import { useTheme } from './theme.tsx';
import { MIN_TARGET } from './target.ts';

export type CheckboxProps = {
  /** Already translated label; it is also the accessibility label. */
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Already translated error text; shown under the box when set. */
  errorText?: string;
  disabled?: boolean;
  /** The box itself, for moving screen-reader focus to it. */
  ref?: ComponentProps<typeof Pressable>['ref'];
};

/** A labelled box the person ticks; the state is read out by screen readers, never colour alone. */
export function Checkbox({ label, checked, onChange, errorText, disabled = false, ref }: CheckboxProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <Pressable
        {...(ref ? { ref } : {})}
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityHint={errorText}
        accessibilityState={{ checked, disabled }}
        disabled={disabled}
        onPress={() => onChange(!checked)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: MIN_TARGET,
          gap: theme.spacing.space2,
          opacity: disabled ? 0.4 : 1,
        }}
      >
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: theme.radius.md,
            borderWidth: 1,
            borderColor: errorText ? theme.colors.error : checked ? theme.colors.focus : theme.colors.controlBorder,
            backgroundColor: checked ? theme.colors.brand : theme.colors.surface200,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {checked ? (
            <View style={{ width: 12, height: 12, borderRadius: 2, backgroundColor: theme.colors.brandInk }} />
          ) : null}
        </View>
        <View style={{ flex: 1 }}>
          <AppText>{label}</AppText>
        </View>
      </Pressable>
      {errorText ? <ErrorCaption text={errorText} /> : null}
    </View>
  );
}
