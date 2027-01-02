import type { ReactNode } from 'react';
import { Platform, View, type StyleProp, type ViewStyle } from 'react-native';
import { useBlur, useSurfaceKind, useTheme } from './theme.tsx';

export type SurfaceProps = {
  children: ReactNode;
  /** Layout of the card (direction, gap, padding); the surface owns its radius, border, fill and glass edge. */
  style?: StyleProp<ViewStyle>;
  /** The radius token of the card; the large one by default. */
  radius?: 'md' | 'lg';
  /** The border colour, when the card is not a plain one (an error card uses the accent). */
  borderColor?: string | undefined;
};

const withAlpha = (hex: string, opacity: number): string =>
  `${hex}${Math.round(opacity * 255)
    .toString(16)
    .padStart(2, '0')}`;

/**
 * A card surface (Task 713). Solid themes: the fill, the border and a soft halo. Glass themes: the same translucent fill over a blur
 * (when the app gave the theme a blur component) with the glass edge from the tokens, a 1px inset highlight at the top
 * and the outer drop shadow. Text colours are the theme's, so ink and muted keep their token contrast over the blur.
 */
export function Surface({ children, style, radius = 'lg', borderColor }: SurfaceProps) {
  const theme = useTheme();
  const Blur = useBlur();
  const edge = theme.glassEdge;
  const radiusValue = theme.radius[radius];
  // A solid card has the soft halo of the drawings, in the design's own brand colour (ADR-062).
  const halo = useSurfaceKind() === 'solid';
  // A light card is drawn white on its halo, without a hairline; "Contur" and a caller's own border keep theirs.
  const plain = theme.scheme === 'light' && !theme.id.endsWith('outline');
  // Android's blur view draws a flat tint, which would hide the colour behind the card: the translucent fill is the glass there.
  const drawBlur = theme.glass && Blur !== null && Platform.OS === 'ios';
  return (
    <View
      style={[
        {
          borderRadius: radiusValue,
          borderWidth: 1,
          borderColor: borderColor ?? (plain ? 'transparent' : theme.colors.cardBorder),
          backgroundColor: plain ? '#ffffff' : theme.colors.surface200,
        },
        // Android ignores the iOS shadow props; boxShadow takes the same token, its blur the CSS one again.
        edge?.shadow && Platform.OS === 'android'
          ? {
              boxShadow: [
                {
                  offsetX: edge.shadow.offsetX,
                  offsetY: edge.shadow.offsetY,
                  blurRadius: edge.shadow.radius * 2,
                  color: withAlpha(edge.shadow.color, edge.shadow.opacity),
                },
              ],
            }
          : null,
        halo
          ? {
              boxShadow: [{ offsetX: 0, offsetY: 12, blurRadius: 28, color: withAlpha(theme.colors.brand, 0.16) }],
            }
          : null,
        edge?.shadow
          ? {
              shadowColor: edge.shadow.color,
              shadowOpacity: edge.shadow.opacity,
              shadowRadius: edge.shadow.radius,
              shadowOffset: { width: edge.shadow.offsetX, height: edge.shadow.offsetY },
            }
          : null,
        style,
      ]}
    >
      {/* Only the glass layers are clipped: clipping the card itself would cut off its iOS shadow. */}
      {drawBlur || edge?.highlight ? (
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            right: 0,
            bottom: 0,
            left: 0,
            borderRadius: radiusValue - 1,
            overflow: 'hidden',
          }}
        >
          {drawBlur ? (
            <Blur
              intensity={Math.min(100, theme.glassBlur * 3)}
              tint={theme.scheme}
              style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
            />
          ) : null}
          {edge?.highlight ? (
            <View
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                height: edge.highlight.height,
                backgroundColor: edge.highlight.color,
                opacity: edge.highlight.opacity,
              }}
            />
          ) : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}
