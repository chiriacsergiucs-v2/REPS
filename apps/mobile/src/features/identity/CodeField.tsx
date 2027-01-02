// The emailed code as cells (Task 1074): one real input, so the one-time-code autofill, paste and the screen reader work as
// in any field, drawn as a row of cells that light up as the digits come. A longer code gets more cells.
import { AppText, ErrorCaption, useTheme } from '@reps/ui-native';
import { useState, type ComponentProps } from 'react';
import { TextInput, View } from 'react-native';

const CELLS = 6;

export type CodeFieldProps = {
  /** Already translated label; it is also the accessibility label. */
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onSubmit: () => void;
  errorText?: string | undefined;
  ref?: ComponentProps<typeof TextInput>['ref'];
};

export function CodeField({ label, value, onChangeText, onSubmit, errorText, ref }: CodeFieldProps) {
  const theme = useTheme();
  const [focused, setFocused] = useState(false);
  const typed = [...value.trim()];
  const count = Math.max(CELLS, typed.length);
  const tones = [theme.colors.brand, theme.colors.accent, theme.colors.fresh];
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText variant="caption" color="muted" weight="600">
        {label}
      </AppText>
      <View>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={{ flexDirection: 'row', gap: theme.spacing.space2 }}
        >
          {Array.from({ length: count }, (_, index) => {
            const filled = index < typed.length;
            const next = focused && index === Math.min(typed.length, count - 1);
            // The colour of the plate this digit loads: both sides take the same pair.
            const tone = tones[Math.floor(index / 2) % tones.length] ?? theme.colors.brand;
            const edge = filled || next ? tone : theme.colors.controlBorder;
            return (
              <View
                key={index}
                style={{
                  flex: 1,
                  minHeight: 52,
                  alignItems: 'center',
                  justifyContent: 'center',
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: errorText ? theme.colors.error : edge,
                  backgroundColor: filled
                    ? `${tone}1f`
                    : theme.scheme === 'light'
                      ? '#ffffff'
                      : theme.colors.surface200,
                  ...(next
                    ? { boxShadow: [{ offsetX: 0, offsetY: 0, spreadDistance: 2, blurRadius: 0, color: tone }] }
                    : {}),
                }}
              >
                <AppText size={22} weight="700" maxFontSizeMultiplier={1.3}>
                  {typed[index] ?? ''}
                </AppText>
              </View>
            );
          })}
        </View>
        <TextInput
          {...(ref ? { ref } : {})}
          accessibilityLabel={label}
          accessibilityHint={errorText}
          value={value}
          onChangeText={onChangeText}
          onSubmitEditing={onSubmit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          returnKeyType="go"
          keyboardType="number-pad"
          autoCapitalize="none"
          autoComplete="one-time-code"
          caretHidden
          selectionColor="transparent"
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, color: 'transparent', fontSize: 22 }}
        />
      </View>
      {errorText ? <ErrorCaption text={errorText} /> : null}
    </View>
  );
}
