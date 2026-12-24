// LineChart (Task 217, was PT-415; PF-051): one series drawn as inline SVG, with a text table of the same values.
// Props only: no data fetching, no chart library (QG-08), no domain import. The drawing is hidden from assistive
// technology and carries no meaning of its own (WCAG 1.4.1): the table beside it holds every value (QG-16). Axis numbers
// are formatted in ro-RO (QG-07); axis and category text arrive already translated. Colours are token variables, so
// light and dark follow the theme. A series with no point shows the empty text instead of an axis.
import type { ReactElement } from 'react';
import { LOCALE, t } from '@reps/i18n';

export type ChartPoint = {
  /** The category text of the point, already formatted (for example "7 dec."). */
  label: string;
  value: number;
};

export interface LineChartProps {
  /** What the chart shows; names the figure and the table. Already translated. */
  title: string;
  /** Header of the category column and the horizontal axis text. */
  xLabel: string;
  /** Header of the value column and the vertical axis text, unit included. */
  yLabel: string;
  points: ReadonlyArray<ChartPoint>;
  /** Digits after the decimal comma on the axis and in the table. */
  fractionDigits?: number;
}

const WIDTH = 320;
const HEIGHT = 160;
const PAD = { left: 44, right: 12, top: 12, bottom: 28 };
const TICKS = 3;
const VIEW_BOX = `0 0 ${WIDTH} ${HEIGHT}`;

function niceMax(max: number): number {
  if (!(max > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= max) ?? max;
  return step;
}

export function LineChart({ title, xLabel, yLabel, points, fractionDigits = 0 }: LineChartProps): ReactElement {
  const finite = points.filter((p) => Number.isFinite(p.value));
  if (finite.length === 0) {
    return (
      <figure className="chart chart--empty">
        <figcaption className="chart__title">{title}</figcaption>
        <p className="chart__empty">{t('chart.empty')}</p>
      </figure>
    );
  }
  const format = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: fractionDigits });
  const min = Math.min(0, ...finite.map((p) => p.value));
  const max = Math.max(min + 1e-9, niceMax(Math.max(...finite.map((p) => p.value))));
  const innerW = WIDTH - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number): number => PAD.left + (finite.length === 1 ? innerW / 2 : (i * innerW) / (finite.length - 1));
  const y = (v: number): number => PAD.top + innerH - ((v - min) / (max - min)) * innerH;
  const path = finite.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
  const ticks = Array.from({ length: TICKS + 1 }, (_, i) => min + ((max - min) * i) / TICKS);
  const first = finite[0];
  const last = finite[finite.length - 1];

  return (
    <figure className="chart">
      <figcaption className="chart__title">{title}</figcaption>
      <svg
        className="chart__svg"
        viewBox={VIEW_BOX}
        width="100%"
        aria-hidden="true"
        focusable="false"
        style={{ maxWidth: WIDTH * 2 }}
      >
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={PAD.left}
              x2={WIDTH - PAD.right}
              y1={y(tick)}
              y2={y(tick)}
              style={{ stroke: 'var(--card-border)', strokeWidth: 1 }}
            />
            <text
              x={PAD.left - 6}
              y={y(tick)}
              textAnchor="end"
              dominantBaseline="middle"
              fontSize="10"
              style={{ fill: 'var(--muted)' }}
            >
              {format.format(tick)}
            </text>
          </g>
        ))}
        <path
          d={path}
          fill="none"
          strokeWidth={2}
          strokeLinejoin="round"
          style={{ stroke: 'var(--chart-line, var(--brand))' }}
        />
        {finite.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.value)} r={3} style={{ fill: 'var(--chart-line, var(--brand))' }} />
        ))}
        {first ? (
          <text
            x={x(0)}
            y={HEIGHT - 8}
            textAnchor={finite.length === 1 ? 'middle' : 'start'}
            fontSize="10"
            style={{ fill: 'var(--muted)' }}
          >
            {first.label}
          </text>
        ) : null}
        {last && finite.length > 1 ? (
          <text x={x(finite.length - 1)} y={HEIGHT - 8} textAnchor="end" fontSize="10" style={{ fill: 'var(--muted)' }}>
            {last.label}
          </text>
        ) : null}
      </svg>
      <p className="chart__axes">{t('chart.axes', { y: yLabel, x: xLabel })}</p>
      <details className="chart__table">
        <summary>{t('chart.showTable')}</summary>
        <table>
          <caption className="visually-hidden">{title}</caption>
          <thead>
            <tr>
              <th scope="col">{xLabel}</th>
              <th scope="col">{yLabel}</th>
            </tr>
          </thead>
          <tbody>
            {finite.map((p, i) => (
              <tr key={i}>
                <th scope="row">{p.label}</th>
                <td>{format.format(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
