import type { DesignId } from '@reps/tokens/themes';
import { memo, useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useDesign, useTheme } from './theme.tsx';

// The places of the web's page background (`ui-kit/base.css`).
const GLOWS = [
  { tone: 'accent', cx: '10%', cy: '8%', rx: '60%', ry: '40%' },
  { tone: 'brand', cx: '92%', cy: '45%', rx: '55%', ry: '40%' },
  { tone: 'fresh', cx: '25%', cy: '100%', rx: '60%', ry: '45%' },
] as const;

// The glows are drawn in a fixed box that the view stretches to its own size. react-native-svg keeps the first path of a
// shape sized in percentages, so with "100%" the glow stayed at the old size when an iPhone Duo opened (Task 1056).
const BOX = 100;
const VIEW_BOX = [0, 0, BOX, BOX].join(' ');

type Tone = (typeof GLOWS)[number]['tone'];
type Strength = { dark: number; light: number };

// The strengths of the web (`designs.css` --wash-*): held low, so text over the glow keeps 4.5:1.
// The three washes of each design, from the Stitch drawings (ADR-062); the tones name the glow's place.
const WASHES: Record<DesignId, Record<Tone, string>> = {
  barbat: { accent: '#2563eb', brand: '#0d9488', fresh: '#4f46e5' },
  femeie: { accent: '#e11d48', brand: '#9333ea', fresh: '#10b981' },
};
const OPACITY: Record<Tone, Strength> = {
  accent: { dark: 0.11, light: 0.22 },
  brand: { dark: 0.11, light: 0.22 },
  fresh: { dark: 0.09, light: 0.18 },
};

const fillOf = (gradient: string): string => `url(#${gradient})`;

/** The watercolor washes behind every surface. Decorative. */
export const Ambient = memo(function Ambient() {
  const theme = useTheme();
  const washes = WASHES[useDesign()];
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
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
            const color = washes[tone];
            return (
              <RadialGradient key={tone} id={id + tone} cx={cx} cy={cy} rx={rx} ry={ry} fx={cx} fy={cy}>
                <Stop offset="0" stopColor={color} stopOpacity={OPACITY[tone][theme.scheme]} />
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
