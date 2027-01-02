import type { ComponentProps } from 'react';
import { TextInput, View, type TextInputProps } from 'react-native';
import { AppText } from './AppText.tsx';
import { ErrorCaption } from './ErrorCaption.tsx';
import { useTheme } from './theme.tsx';
import { MIN_TARGET } from './target.ts';

export type TextFieldProps = Pick<
  TextInputProps,
  | 'keyboardType'
  | 'autoCapitalize'
  | 'autoComplete'
  | 'autoCorrect'
  | 'autoFocus'
  | 'secureTextEntry'
  | 'editable'
  | 'maxLength'
  | 'multiline'
  | 'returnKeyType'
  | 'onSubmitEditing'
> & {
  /** Already translated label; it is also the accessibility label. */
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  /** Already translated name for screen readers, when the visible label does not say which item it belongs to. */
  accessibilityLabel?: string;
  /** Already translated error text; shown under the field when set. */
  errorText?: string;
  /** Already translated help; shown under the field and read with it. */
  hint?: string;
  /** Already translated unit shown inside the field's end; read with the field. */
  suffix?: string;
  /**
   * For a short number between two buttons: centred with a narrow padding, and selected on focus so that typing replaces
   * it. The caller shows the label, the hint and the error.
   */
  compact?: boolean;
  /** The input itself, for moving screen-reader focus to it. */
  ref?: ComponentProps<typeof TextInput>['ref'];
};

/** A labelled text input on a card surface. */
export function TextField({
  label,
  accessibilityLabel = label,
  value,
  onChangeText,
  placeholder,
  errorText,
  hint,
  suffix,
  compact = false,
  ref,
  ...input
}: TextFieldProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      {compact ? null : (
        <AppText variant="caption" color="muted" weight="600">
          {label}
        </AppText>
      )}
      <View>
        <TextInput
          {...input}
          {...(ref ? { ref } : {})}
          selectTextOnFocus={compact}
          accessibilityLabel={accessibilityLabel}
          accessibilityHint={[suffix, errorText, hint].filter(Boolean).join(' ') || undefined}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.colors.muted}
          style={{
            minHeight: MIN_TARGET,
            color: theme.colors.ink,
            fontFamily: 'Inter',
            fontSize: theme.text.body.fontSize,
            lineHeight: theme.text.body.lineHeight,
            paddingVertical: theme.spacing.space2,
            ...(input.multiline ? { textAlignVertical: 'top' as const } : {}),
            paddingHorizontal: compact ? theme.spacing.space1 : theme.spacing.space4,
            ...(compact ? { textAlign: 'center' as const } : {}),
            ...(suffix ? { paddingRight: theme.spacing.space6 * 2.5 } : {}),
            borderRadius: 12,
            borderWidth: 1,
            // control-border keeps 3:1 (WCAG 1.4.11), which wins over the drawn pale edge.
            borderColor: errorText ? theme.colors.error : theme.colors.controlBorder,
            backgroundColor: theme.scheme === 'light' ? '#ffffff' : theme.colors.surface200,
          }}
        />
        {suffix ? (
          <View
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ position: 'absolute', top: 0, bottom: 0, right: theme.spacing.space4, justifyContent: 'center' }}
          >
            <AppText variant="caption" color="muted" weight="600">
              {suffix}
            </AppText>
          </View>
        ) : null}
      </View>
      {hint && !compact ? <AppText color="muted">{hint}</AppText> : null}
      {errorText && !compact ? <ErrorCaption text={errorText} /> : null}
    </View>
  );
}
