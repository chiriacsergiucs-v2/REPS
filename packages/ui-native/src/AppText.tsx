import type { ColorName, TextStyleName } from '@reps/tokens';
import type { ComponentRef, Ref } from 'react';
import { Text, type TextProps } from 'react-native';
import { useAnnounce } from './a11y.ts';
import { useTheme } from './theme.tsx';

export type AppTextProps = Omit<TextProps, 'children' | 'style'> & {
  /** Already translated text: the caller passes `t(key)`, never a literal. */
  children: string;
  variant?: TextStyleName;
  color?: ColorName;
  /** The text itself, for a screen that moves screen-reader focus to it. */
  ref?: Ref<ComponentRef<typeof Text>>;
};

/**
 * Text in one of the type scale's styles and a token colour. A title is a heading; an alert is announced on iOS when it
 * appears, other live-region text when it changes.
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
  // An alert speaks as it appears; other live text (a month, a date, a state) only when it changes.
  useAnnounce(live === 'polite' || live === 'assertive' ? children : null, { onMount: role === 'alert' });
  return (
    <Text
      {...rest}
      accessibilityRole={role}
      accessibilityLiveRegion={live}
      style={{ color: theme.colors[color], fontSize, lineHeight, fontWeight, flexShrink: 1 }}
    >
      {children}
    </Text>
  );
}
