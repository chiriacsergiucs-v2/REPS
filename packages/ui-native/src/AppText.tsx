import type { ColorName, TextStyleName } from '@reps/tokens';
import { Text, type TextProps } from 'react-native';
import { useAnnounce } from './a11y.ts';
import { useTheme } from './theme.tsx';

export type AppTextProps = Omit<TextProps, 'children' | 'style'> & {
  /** Already translated text: the caller passes `t(key)`, never a literal. */
  children: string;
  variant?: TextStyleName;
  color?: ColorName;
};

/**
 * Text in one of the type scale's styles and a token colour. A title is a heading; an alert or live-region text is also
 * announced on iOS.
 */
export function AppText({
  children,
  variant = 'body',
  color = 'ink',
  accessibilityRole,
  accessibilityLiveRegion,
  ...rest
}: AppTextProps) {
  const theme = useTheme();
  const { fontSize, lineHeight, fontWeight } = theme.text[variant];
  const role = accessibilityRole ?? (variant === 'title' ? 'header' : undefined);
  const live = accessibilityLiveRegion ?? (role === 'alert' ? 'polite' : undefined);
  useAnnounce(live === 'polite' || live === 'assertive' ? children : null);
  return (
    <Text
      {...rest}
      accessibilityRole={role}
      accessibilityLiveRegion={live}
      style={{ color: theme.colors[color], fontSize, lineHeight, fontWeight }}
    >
      {children}
    </Text>
  );
}
