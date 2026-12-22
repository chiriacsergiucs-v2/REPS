import { TextInput, View, type TextInputProps } from 'react-native';
import { useAnnounce } from './a11y.ts';
import { AppText } from './AppText.tsx';
import { ErrorCaption } from './ErrorCaption.tsx';
import { useTheme } from './theme.tsx';

export type TextFieldProps = Pick<
  TextInputProps,
  'keyboardType' | 'autoCapitalize' | 'autoComplete' | 'secureTextEntry' | 'editable'
> & {
  /** Already translated label; it is also the accessibility label. */
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  /** Already translated error text; shown under the field when set. */
  errorText?: string;
};

/** A labelled text input on a card surface. */
export function TextField({ label, value, onChangeText, placeholder, errorText, ...input }: TextFieldProps) {
  const theme = useTheme();
  useAnnounce(errorText, true);
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText variant="caption" color="muted">
        {label}
      </AppText>
      <TextInput
        {...input}
        accessibilityLabel={label}
        accessibilityHint={errorText}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.muted}
        style={{
          minHeight: 44,
          color: theme.colors.ink,
          fontSize: theme.text.body.fontSize,
          lineHeight: theme.text.body.lineHeight,
          paddingVertical: theme.spacing.space2,
          paddingHorizontal: theme.spacing.space4,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          borderColor: errorText ? theme.colors.accent : theme.colors.controlBorder,
          backgroundColor: theme.colors.surface200,
        }}
      />
      {errorText ? <ErrorCaption text={errorText} /> : null}
    </View>
  );
}
