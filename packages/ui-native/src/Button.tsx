import { Pressable } from 'react-native';
import { AppText } from './AppText.tsx';
import { useTheme } from './theme.tsx';

export type ButtonProps = {
  /** Already translated label. */
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
};

/** A pill button: primary is the brand fill with its ink text, secondary is a card surface with a hairline. */
export function Button({ label, onPress, variant = 'primary', disabled = false }: ButtonProps) {
  const theme = useTheme();
  const primary = variant === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: theme.spacing.space4,
        paddingHorizontal: theme.spacing.space6,
        borderRadius: theme.radius.pill,
        borderWidth: primary ? 0 : 1,
        borderColor: theme.colors.cardBorder,
        backgroundColor: primary ? theme.colors.brand : theme.colors.surface200,
        opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
      })}
    >
      <AppText color={primary ? 'brandInk' : 'ink'}>{label}</AppText>
    </Pressable>
  );
}
