import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { drawnFraction } from './MacroBar.tsx';
import { useTheme, type BarTone } from './theme.tsx';

const STROKE = 10;
const RADIUS = 45;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/**
 * The goal ring (UI-D30): decorative, the figures stay as text beside it, so it is hidden from screen readers. Above the
 * goal the ring is full; a value that is not a number draws an empty one.
 */
export function ProgressRing({
  fraction,
  tone = 'accent',
  size = 96,
}: {
  fraction: number;
  tone?: BarTone;
  size?: number;
}) {
  const theme = useTheme();
  const drawn = drawnFraction(fraction);
  const color = theme.colors[tone];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100" fill="none">
        <Circle cx={50} cy={50} r={RADIUS} stroke={color} strokeOpacity={0.25} strokeWidth={STROKE} />
        {drawn > 0 ? (
          <Circle
            cx={50}
            cy={50}
            r={RADIUS}
            stroke={color}
            strokeWidth={STROKE}
            strokeLinecap="round"
            strokeDasharray={[CIRCUMFERENCE, CIRCUMFERENCE]}
            strokeDashoffset={CIRCUMFERENCE * (1 - drawn)}
            transform="rotate(-90 50 50)"
          />
        ) : null}
      </Svg>
    </View>
  );
}
