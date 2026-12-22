import { Pressable, View } from 'react-native';
import { useAnnounce } from './a11y.ts';
import { AppText } from './AppText.tsx';
import { ErrorCaption } from './ErrorCaption.tsx';
import { useTheme } from './theme.tsx';

export type CheckboxProps = {
  /** Already translated label; it is also the accessibility label. */
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** Already translated error text; shown under the box when set. */
  errorText?: string;
  disabled?: boolean;
};

/** A labelled box the person ticks; the state is read out by screen readers, never colour alone. */
export function Checkbox({ label, checked, onChange, errorText, disabled = false }: CheckboxProps) {
  const theme = useTheme();
  useAnnounce(errorText, true);
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityHint={errorText}
        accessibilityState={{ checked, disabled }}
        disabled={disabled}
        onPress={() => onChange(!checked)}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 44,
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
            borderColor: errorText ? theme.colors.accent : checked ? theme.colors.focus : theme.colors.controlBorder,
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
