import type { ColorName, TextStyleName } from '@reps/tokens';
import { Text, type TextProps } from 'react-native';
import { useTheme } from './theme.tsx';

export type AppTextProps = Omit<TextProps, 'children' | 'style'> & {
  /** Already translated text: the caller passes `t(key)`, never a literal. */
  children: string;
  variant?: TextStyleName;
  color?: ColorName;
};

/** Text in one of the type scale's styles and a token colour. */
export function AppText({ children, variant = 'body', color = 'ink', ...rest }: AppTextProps) {
  const theme = useTheme();
  const { fontSize, lineHeight, fontWeight } = theme.text[variant];
  return (
    <Text {...rest} style={{ color: theme.colors[color], fontSize, lineHeight, fontWeight }}>
      {children}
    </Text>
  );
}
