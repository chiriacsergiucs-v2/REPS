// The sparkline of the trends screen (Task 133, F-125): the day totals as a thin line and their moving average as a thick
// one, placed by date so a gap in the log shows as distance. Inline SVG, no chart library (QG-08). `label` is its text
// alternative; the numbers themselves are in the table beside it. Colours are token variables.
import type { ReactElement } from 'react';
import type { CivilDate } from '@reps/shared/time';

export interface SparklineProps {
  points: ReadonlyArray<{ date: CivilDate; value: number; average: number }>;
  /** Already translated. */
  label: string;
}

const WIDTH = 300;
const HEIGHT = 96;
const PAD = 4;
const VIEW_BOX = `0 0 ${WIDTH} ${HEIGHT}`;

export function Sparkline({ points, label }: SparklineProps): ReactElement {
  const days = points.map((p) => Date.parse(p.date));
  const values = points.flatMap((p) => [p.value, p.average]);
  const [firstDay, lastDay] = [Math.min(...days), Math.max(...days)];
  const [low, high] = [Math.min(...values), Math.max(...values)];
  // One day, or one same value, sits in the middle.
  const place = (v: number, from: number, to: number, size: number): number =>
    to === from ? size / 2 : PAD + ((v - from) / (to - from)) * (size - 2 * PAD);
  const line = (key: 'value' | 'average'): string =>
    points
      .map((p, i) =>
        [
          place(days[i] ?? firstDay, firstDay, lastDay, WIDTH).toFixed(1),
          (HEIGHT - place(p[key], low, high, HEIGHT)).toFixed(1),
        ].join(','),
      )
      .join(' ');
  // Round caps draw a single point as a dot only when the line has a second, equal point.
  const drawn = (key: 'value' | 'average'): string => (points.length === 1 ? `${line(key)} ${line(key)}` : line(key));
  return (
    <svg className="chart__svg" viewBox={VIEW_BOX} width="100%" role="img" aria-label={label}>
      <polyline
        points={drawn('value')}
        fill="none"
        strokeWidth={1}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ stroke: 'var(--muted)' }}
      />
      <polyline
        points={drawn('average')}
        fill="none"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ stroke: 'var(--chart-average, var(--fresh))' }}
      />
    </svg>
  );
}
