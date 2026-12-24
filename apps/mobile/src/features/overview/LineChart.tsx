// The drawn line of one history series (Task 897; web: ui-kit/LineChart.tsx), with plain views: grid lines with their
// ro-RO values, the line, its points and the first and last category. It carries no meaning of its own: it is hidden
// from screen readers and the values are listed under it (QG-16). Colours are theme tokens.
import { LOCALE } from '@reps/i18n';
import { AppText, useTheme } from '@reps/ui-native';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

export type ChartPoint = { label: string; value: number };

const HEIGHT = 160;
const PAD = { left: 48, right: 8, bottom: 8 };
const TICKS = 3;
const MAX_SCALE = 2;
const ROW = 16;

function niceMax(max: number): number {
  if (!(max > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= max) ?? max;
}

export function LineChart({ points }: { points: ReadonlyArray<ChartPoint> }) {
  const theme = useTheme();
  // On the light themes the brand and fresh greens are under 3:1 on the page (WCAG 1.4.11): the line takes the dark green
  // of `focus` there. A chosen accent that is dark enough keeps its colour.
  const { brand, accent, focus } = theme.colors;
  const line = theme.scheme === 'light' && brand !== accent ? focus : brand;
  const [width, setWidth] = useState(320);
  // The axis numbers follow the system text size, up to 200 % (WCAG 1.4.4); their column and row grow with them.
  const scale = Math.min(Math.max(useWindowDimensions().fontScale, 1), MAX_SCALE);
  const row = ROW * scale;
  const left = PAD.left * scale;
  const top = row / 2;
  const finite = points.filter((p) => Number.isFinite(p.value));
  const first = finite[0];
  const last = finite[finite.length - 1];
  if (!first || !last) return null;
  const format = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
  const min = Math.min(0, ...finite.map((p) => p.value));
  const max = Math.max(min + 1e-9, niceMax(Math.max(...finite.map((p) => p.value))));
  const innerW = width - left - PAD.right;
  const innerH = HEIGHT - top - PAD.bottom;
  const x = (i: number) => left + (finite.length === 1 ? innerW / 2 : (i * innerW) / (finite.length - 1));
  const y = (v: number) => top + innerH - ((v - min) / (max - min)) * innerH;
  const ticks = Array.from({ length: TICKS + 1 }, (_, i) => min + ((max - min) * i) / TICKS);
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ height: HEIGHT }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {ticks.map((tick) => (
          <View
            key={tick}
            style={{ position: 'absolute', left: 0, right: PAD.right, top: y(tick) - row / 2, height: row }}
          >
            <View
              style={{
                position: 'absolute',
                left,
                right: 0,
                top: row / 2,
                height: 1,
                backgroundColor: theme.colors.cardBorder,
              }}
            />
            <AppText variant="caption" color="muted" numberOfLines={1} maxFontSizeMultiplier={MAX_SCALE}>
              {format.format(tick)}
            </AppText>
          </View>
        ))}
        {finite.slice(1).map((p, i) => {
          const from = { x: x(i), y: y(finite[i]?.value ?? 0) };
          const to = { x: x(i + 1), y: y(p.value) };
          const length = Math.hypot(to.x - from.x, to.y - from.y);
          // A view turns about its centre: it is centred on the middle of the segment.
          return (
            <View
              key={i}
              style={{
                position: 'absolute',
                left: (from.x + to.x - length) / 2,
                top: (from.y + to.y) / 2 - 1,
                width: length,
                height: 2,
                backgroundColor: line,
                transform: [{ rotate: `${Math.atan2(to.y - from.y, to.x - from.x)}rad` }],
              }}
            />
          );
        })}
        {finite.map((p, i) => (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: x(i) - 3,
              top: y(p.value) - 3,
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: line,
            }}
          />
        ))}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: finite.length === 1 ? 'center' : 'space-between' }}>
        <AppText variant="caption" color="muted">
          {first.label}
        </AppText>
        {finite.length > 1 ? (
          <AppText variant="caption" color="muted">
            {last.label}
          </AppText>
        ) : null}
      </View>
    </View>
  );
}
