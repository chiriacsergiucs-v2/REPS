// The sparkline of the trends screen (web: food/ui/Sparkline.tsx; F-125): the day totals as a thin line and their moving
// average as a thick one, placed by date. `label` is its text alternative; the numbers are in the table below it.
import { sparklineLines, type SparklinePoint } from '@reps/domain-food';
import { useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polygon, Polyline } from 'react-native-svg';

const WIDTH = 300;
const HEIGHT = 96;
/** The drawn height stops here, so on an unfolded iPhone Duo the chart gets wider, not taller (Task 1056). */
const MAX_DRAWN_HEIGHT = 144;
const PAD = 4;

export function Sparkline({
  points,
  label,
  tone = 'brand',
}: {
  points: ReadonlyArray<SparklinePoint>;
  label: string;
  tone?: 'brand' | 'fresh';
}) {
  const theme = useTheme();
  const [drawnWidth, setDrawnWidth] = useState(0);
  const width = Math.max(WIDTH, (drawnWidth / MAX_DRAWN_HEIGHT) * HEIGHT);
  // On the light themes the brand and fresh greens are under 3:1 on the page (WCAG 1.4.11), as in overview/LineChart.tsx.
  const { brand, accent, focus, cardBorder } = theme.colors;
  const average = theme.scheme === 'light' && brand !== accent ? focus : theme.colors[tone];
  const lines = sparklineLines(points, { width, height: HEIGHT, pad: PAD });
  const coords = lines.average.split(' ');
  const [lastX, lastY] = (coords[coords.length - 1] ?? '').split(',');
  const [firstX] = (coords[0] ?? '').split(',');
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ aspectRatio: width / HEIGHT }}
      onLayout={(event) => setDrawnWidth(event.nativeEvent.layout.width)}
    >
      <Svg width="100%" height="100%" viewBox={[0, 0, width, HEIGHT].join(' ')} fill="none">
        {[PAD, HEIGHT / 2, HEIGHT - PAD].map((y) => (
          <Line key={y} x1={0} x2={width} y1={y} y2={y} stroke={cardBorder} strokeWidth={1} />
        ))}
        <Polygon
          points={[[firstX, HEIGHT].join(','), lines.average, [lastX, HEIGHT].join(',')].join(' ')}
          fill={average}
          fillOpacity={0.08}
        />
        <Polyline
          points={lines.value}
          stroke={average}
          strokeOpacity={0.6}
          strokeWidth={1}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Polyline
          points={lines.average}
          stroke={average}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={lastX} cy={lastY} r={PAD} fill={average} />
      </Svg>
    </View>
  );
}
