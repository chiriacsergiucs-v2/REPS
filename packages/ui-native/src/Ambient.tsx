import type { DesignId } from '@reps/tokens/themes';
import { memo, useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useDesign, useSurfaceKind, useTheme } from './theme.tsx';

// The places of the web's page background (`ui-kit/base.css`).
const GLOWS = [
  { tone: 'accent', cx: '10%', cy: '8%', rx: '60%', ry: '40%' },
  { tone: 'brand', cx: '92%', cy: '45%', rx: '55%', ry: '40%' },
  { tone: 'fresh', cx: '25%', cy: '100%', rx: '60%', ry: '45%' },
] as const;

// The glows are drawn in a fixed box that the view stretches to its own size. react-native-svg keeps the first path of a
// shape sized in percentages, so with "100%" the glow stayed at the old size when an iPhone Duo opened (Task 1048).
const BOX = 100;
const VIEW_BOX = [0, 0, BOX, BOX].join(' ');

type Tone = (typeof GLOWS)[number]['tone'];
/** `color` when the glow is not the theme's own tone. */
type Strength = { dark: number; light: number; color?: string };

// The strengths of the web (`tokens.css` --ambient-*, `designs.css`): held low, so text on a card over the glow keeps 4.5:1.
const OWN: Record<Tone, Strength> = {
  accent: { dark: 0.2, light: 0.09 },
  brand: { dark: 0.14, light: 0.24 },
  fresh: { dark: 0.14, light: 0.18 },
};
const STRENGTHS: Record<DesignId, Record<Tone, Strength> | null> = {
  reps: OWN,
  'quiet-luxury': null,
  'liquid-glass': {
    accent: { dark: 0.34, light: 0.16, color: '#4380d6' },
    brand: { dark: 0.3, light: 0.2, color: '#77c9db' },
    fresh: { dark: 0.18, light: 0.08, color: '#4380d6' },
  },
  'dark-titanium': OWN,
};

const fillOf = (gradient: string): string => `url(#${gradient})`;

/** The colour behind the glass and outline surfaces; the solid one draws none. Decorative. */
export const Ambient = memo(function Ambient() {
  const theme = useTheme();
  const surface = useSurfaceKind();
  const strengths = STRENGTHS[useDesign()];
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  if (surface === 'solid' || !strengths) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
    >
      <Svg width="100%" height="100%" viewBox={VIEW_BOX} preserveAspectRatio="none">
        <Defs>
          {GLOWS.map(({ tone, cx, cy, rx, ry }) => {
            const color = strengths[tone].color ?? theme.colors[tone];
            return (
              <RadialGradient key={tone} id={id + tone} cx={cx} cy={cy} rx={rx} ry={ry} fx={cx} fy={cy}>
                <Stop offset="0" stopColor={color} stopOpacity={strengths[tone][theme.scheme]} />
                <Stop offset="1" stopColor={color} stopOpacity={0} />
              </RadialGradient>
            );
          })}
        </Defs>
        {GLOWS.map(({ tone }) => (
          <Rect key={tone} x={0} y={0} width={BOX} height={BOX} fill={fillOf(id + tone)} />
        ))}
      </Svg>
    </View>
  );
});
