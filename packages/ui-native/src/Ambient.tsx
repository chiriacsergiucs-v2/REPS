import { memo, useId } from 'react';
import { View } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useTheme } from './theme.tsx';

// The places and strengths of the web's page background (`ui-kit/base.css`, `tokens.css` --ambient-*): held low, so text
// on a card over it keeps 4.5:1.
const GLOWS = [
  { tone: 'accent', cx: '10%', cy: '8%', rx: '60%', ry: '40%', dark: 0.2, light: 0.09 },
  { tone: 'brand', cx: '92%', cy: '45%', rx: '55%', ry: '40%', dark: 0.14, light: 0.24 },
  { tone: 'fresh', cx: '25%', cy: '100%', rx: '60%', ry: '45%', dark: 0.14, light: 0.18 },
] as const;

const fillOf = (gradient: string): string => `url(#${gradient})`;

/** The colour behind the glass themes; the solid themes draw none. Decorative. */
export const Ambient = memo(function Ambient() {
  const theme = useTheme();
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  if (!theme.glass) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }}
    >
      <Svg width="100%" height="100%">
        <Defs>
          {GLOWS.map(({ tone, cx, cy, rx, ry, ...strength }) => (
            <RadialGradient key={tone} id={id + tone} cx={cx} cy={cy} rx={rx} ry={ry} fx={cx} fy={cy}>
              <Stop offset="0" stopColor={theme.colors[tone]} stopOpacity={strength[theme.scheme]} />
              <Stop offset="1" stopColor={theme.colors[tone]} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {GLOWS.map(({ tone }) => (
          <Rect key={tone} x="0" y="0" width="100%" height="100%" fill={fillOf(id + tone)} />
        ))}
      </Svg>
    </View>
  );
});
