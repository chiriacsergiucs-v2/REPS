// The sparkline of the trends screen (Task 133, F-125): the day totals as a thin line and their moving average as a thick
// one, placed by date so a gap in the log shows as distance. Inline SVG, no chart library (QG-08). `label` is its text
// alternative; the numbers themselves are in the table beside it. Colours are token variables: the average takes --brand,
// as on native, which `.chart__svg` keeps at 3:1 or more on the light themes (content.css).
import type { ReactElement } from 'react';
import { sparklineLines } from '@reps/domain-food/model';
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
  const lines = sparklineLines(points, { width: WIDTH, height: HEIGHT, pad: PAD });
  return (
    <svg className="chart__svg" viewBox={VIEW_BOX} width="100%" role="img" aria-label={label}>
      <polyline
        points={lines.value}
        fill="none"
        strokeWidth={1}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ stroke: 'var(--muted)' }}
      />
      <polyline
        points={lines.average}
        fill="none"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ stroke: 'var(--brand)' }}
      />
    </svg>
  );
}
