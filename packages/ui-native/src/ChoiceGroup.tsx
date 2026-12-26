import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { AppText } from './AppText.tsx';
import { ErrorCaption } from './ErrorCaption.tsx';
import { Icon } from './Icon.tsx';
import { useTheme } from './theme.tsx';
import { MIN_TARGET } from './target.ts';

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
  /** The first option, for moving screen-reader focus to the group. */
  ref?: ComponentProps<typeof Pressable>['ref'];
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
  ref,
}: ChoiceGroupProps<V>) {
  const stack = layout === 'stack';
  const theme = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={legend} style={{ gap: theme.spacing.space1 }}>
      <AppText>{legend}</AppText>
      <View
        style={
          stack ? { gap: theme.spacing.space1 } : { flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }
        }
      >
        {options.map((option, index) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              {...(index === 0 && ref ? { ref } : {})}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              // The wrapping View is not read by screen readers, so each option names its group; the error is said once.
              accessibilityHint={index === 0 && errorText ? `${legend}. ${errorText}` : legend}
              accessibilityState={{ selected, checked: selected, disabled }}
              disabled={disabled}
              onPress={() => onChange(option.value)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: stack ? 'flex-start' : 'center',
                gap: theme.spacing.space1,
                minHeight: MIN_TARGET,
                paddingVertical: theme.spacing.space2,
                paddingHorizontal: theme.spacing.space4,
                borderRadius: stack ? theme.radius.md : theme.radius.pill,
                borderWidth: 1,
                borderColor: selected ? theme.colors.focus : theme.colors.controlBorder,
                backgroundColor: selected && !stack ? theme.colors.brand : theme.colors.surface200,
                opacity: disabled ? 0.4 : 1,
              }}
            >
              {/* The mark tells the chosen option apart without colour. */}
              {selected ? <Icon name="check" color={theme.colors[stack ? 'focus' : 'brandInk']} /> : null}
              <AppText
                color={selected ? (stack ? 'focus' : 'brandInk') : 'ink'}
                {...(selected ? { weight: '600' as const } : {})}
                shrink
              >
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {errorText ? <ErrorCaption text={errorText} /> : null}
    </View>
  );
}
