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
  ref,
  ...input
}: TextFieldProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText>{label}</AppText>
      <TextInput
        {...input}
        {...(ref ? { ref } : {})}
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={[errorText, hint].filter(Boolean).join(' ') || undefined}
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
          paddingHorizontal: theme.spacing.space4,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          borderColor: errorText ? theme.colors.error : theme.colors.controlBorder,
          backgroundColor: theme.colors.surface200,
        }}
      />
      {hint ? <AppText color="muted">{hint}</AppText> : null}
      {errorText ? <ErrorCaption text={errorText} /> : null}
    </View>
  );
}
