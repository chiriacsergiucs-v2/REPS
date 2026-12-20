import { Pressable, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { ErrorCaption } from './ErrorCaption.tsx';
import { useTheme } from './theme.tsx';

export type ChoiceGroupProps<V extends string> = {
  /** Already translated group label; it is also the accessibility label of the group. */
  legend: string;
  /** The chosen value, null while nothing is chosen. */
  value: V | null;
  /** Already translated option labels. */
  options: ReadonlyArray<{ value: V; label: string }>;
  onChange: (value: V) => void;
  /** Already translated error text; shown under the options when set. */
  errorText?: string;
  disabled?: boolean;
  /** `pills` (default) wrap in a row; `stack` draws one full-width row per option, for long labels. */
  layout?: 'pills' | 'stack';
};

/** A labelled single choice drawn as pills or stacked rows (radio semantics for screen readers). */
export function ChoiceGroup<V extends string>({
  legend,
  value,
  options,
  onChange,
  errorText,
  disabled = false,
  layout = 'pills',
}: ChoiceGroupProps<V>) {
  const stack = layout === 'stack';
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={legend} style={{ gap: theme.spacing.space1 }}>
      <AppText variant="caption" color="muted">
        {legend}
      </AppText>
      <View
        style={
          stack ? { gap: theme.spacing.space1 } : { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }
        }
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected, disabled }}
              disabled={disabled}
              onPress={() => onChange(option.value)}
              style={{
                paddingVertical: theme.spacing.space2,
                paddingHorizontal: theme.spacing.space4,
                borderRadius: stack ? theme.radius.md : theme.radius.pill,
                borderWidth: 1,
                borderColor: selected ? theme.colors.brand : theme.colors.cardBorder,
                backgroundColor: selected && !stack ? theme.colors.brand : theme.colors.surface200,
                opacity: disabled ? 0.4 : 1,
              }}
            >
              <AppText color={selected ? (stack ? 'brand' : 'brandInk') : 'ink'}>{option.label}</AppText>
            </Pressable>
          );
        })}
      </View>
      {errorText ? <ErrorCaption text={errorText} /> : null}
    </View>
  );
}
