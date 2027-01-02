// The sparkline of the trends screen (Task 133, F-125): the day totals as a thin line and their moving average as a thick
// one, placed by date so a gap in the log shows as distance. Inline SVG, no chart library (QG-08). `label` is its text
// alternative; the numbers themselves are in the table beside it. Colours are token variables.
import type { ReactElement } from 'react';
import { sparklineLines } from '@reps/domain-food/model';
import type { CivilDate } from '@reps/shared/time';

export interface SparklineProps {
  /** The formatted ends of the vertical axis, written beside the drawing; the label already says the values. */
  axis: { min: string; max: string };
  points: ReadonlyArray<{ date: CivilDate; value: number; average: number }>;
  /** Already translated. */
  label: string;
  /** The colour of the average line and its area. */
  tone?: 'brand' | 'fresh';
}

const WIDTH = 300;
const HEIGHT = 96;
const PAD = 4;
const VIEW_BOX = `0 0 ${WIDTH} ${HEIGHT}`;

export function Sparkline({ points, label, axis, tone = 'brand' }: SparklineProps): ReactElement {
  const lines = sparklineLines(points, { width: WIDTH, height: HEIGHT, pad: PAD });
  const color = `var(--${tone})`;
  const average = lines.average.split(' ');
  const [lastX, lastY] = (average[average.length - 1] ?? '').split(',');
  const [firstX] = (average[0] ?? '').split(',');
  return (
    <div>
      <p className="chart__axes" aria-hidden="true">
        {axis.max}
      </p>
      <svg className="chart__svg" viewBox={VIEW_BOX} width="100%" role="img" aria-label={label}>
        {[PAD, HEIGHT / 2, HEIGHT - PAD].map((y) => (
          <line key={y} className="b7-grid" x1={0} x2={WIDTH} y1={y} y2={y} />
        ))}
        <polygon
          points={[[firstX, HEIGHT].join(','), lines.average, [lastX, HEIGHT].join(',')].join(' ')}
          style={{ fill: color, opacity: 0.08 }}
        />
        <polyline
          points={lines.value}
          fill="none"
          strokeWidth={1}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ stroke: color, opacity: 0.6 }}
        />
        <polyline
          points={lines.average}
          fill="none"
          strokeWidth={3}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ stroke: color }}
        />
        <circle cx={lastX} cy={lastY} r={PAD} style={{ fill: color }} />
      </svg>
      <p className="chart__axes" aria-hidden="true">
        {axis.min}
      </p>
    </div>
  );
}
