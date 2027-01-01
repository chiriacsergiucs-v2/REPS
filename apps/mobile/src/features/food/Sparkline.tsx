// The sparkline of the trends screen (web: food/ui/Sparkline.tsx; F-125): the day totals as a thin line and their moving
// average as a thick one, placed by date. `label` is its text alternative; the numbers are in the table below it.
import { sparklineLines, type SparklinePoint } from '@reps/domain-food';
import { useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Polyline } from 'react-native-svg';

const WIDTH = 300;
const HEIGHT = 96;
/** The drawn height stops here, so on an unfolded iPhone Duo the chart gets wider, not taller (Task 1048). */
const MAX_DRAWN_HEIGHT = 144;
const PAD = 4;

export function Sparkline({ points, label }: { points: ReadonlyArray<SparklinePoint>; label: string }) {
  const theme = useTheme();
  const [drawnWidth, setDrawnWidth] = useState(0);
  const width = Math.max(WIDTH, (drawnWidth / MAX_DRAWN_HEIGHT) * HEIGHT);
  // On the light themes the brand and fresh greens are under 3:1 on the page (WCAG 1.4.11), as in overview/LineChart.tsx.
  const { brand, accent, focus, muted } = theme.colors;
  const average = theme.scheme === 'light' && brand !== accent ? focus : brand;
  const lines = sparklineLines(points, { width, height: HEIGHT, pad: PAD });
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      style={{ aspectRatio: width / HEIGHT }}
      onLayout={(event) => setDrawnWidth(event.nativeEvent.layout.width)}
    >
      <Svg width="100%" height="100%" viewBox={[0, 0, width, HEIGHT].join(' ')} fill="none">
        <Polyline points={lines.value} stroke={muted} strokeWidth={1} strokeLinecap="round" strokeLinejoin="round" />
        <Polyline
          points={lines.average}
          stroke={average}
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    </View>
  );
}
