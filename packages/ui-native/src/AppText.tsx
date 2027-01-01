import type { ColorName, TextStyle, TextStyleName } from '@reps/tokens';
import type { ComponentRef, Ref } from 'react';
import { Text, type TextProps } from 'react-native';
import { useAnnounce } from './a11y.ts';
import { useTheme } from './theme.tsx';

export type AppTextProps = Omit<TextProps, 'children' | 'style'> & {
  /** Already translated text: the caller passes `t(key)`, never a literal. */
  children: string;
  variant?: TextStyleName;
  color?: ColorName;
  /** A weight other than the style's own: a header or a value inside body text. */
  weight?: TextStyle['fontWeight'];
  /** A size of the drawings outside the scale: the wordmark and a row's second line. */
  size?: number;
  align?: 'left' | 'center';
  /** Lets the text wrap beside an icon in a row; on unless a caller says otherwise. */
  shrink?: boolean;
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
  weight,
  size,
  align,
  shrink = true,
  accessibilityRole,
  accessibilityLiveRegion,
  ...rest
}: AppTextProps) {
  const theme = useTheme();
  const { fontSize, lineHeight, fontWeight } = theme.text[variant];
  const role = accessibilityRole ?? (variant === 'title' ? 'header' : undefined);
  // A section's header stands out from the text under it on every screen.
  const drawnWeight = weight ?? (role === 'header' && variant === 'body' ? '700' : fontWeight);
  const live = accessibilityLiveRegion ?? (role === 'alert' ? 'polite' : undefined);
  // An alert speaks as it appears; other live text (a month, a date, a state) only when it changes.
  useAnnounce(live === 'polite' || live === 'assertive' ? children : null, { onMount: role === 'alert' });
  return (
    <Text
      {...rest}
      accessibilityRole={role}
      accessibilityLiveRegion={live}
      style={{
        color: theme.colors[color],
        // The Watercolor fonts (ADR-062): headings and big numbers in Plus Jakarta Sans, the rest in Inter.
        fontFamily: variant === 'title' || variant === 'display' || role === 'header' ? 'Plus Jakarta Sans' : 'Inter',
        fontSize: size ?? fontSize,
        lineHeight: size ? size * 1.25 : lineHeight,
        fontWeight: drawnWeight,
        ...(variant === 'title' ? { letterSpacing: -0.6 } : {}),
        ...(align ? { textAlign: align } : {}),
        ...(shrink ? { flexShrink: 1 } : {}),
      }}
    >
      {children}
    </Text>
  );
}
