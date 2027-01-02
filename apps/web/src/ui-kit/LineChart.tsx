// LineChart (Task 217, was PT-415; PF-051): one series drawn as inline SVG, with a text table of the same values.
// Props only: no data fetching, no chart library (QG-08), no domain import. The drawing is hidden from assistive
// technology and carries no meaning of its own (WCAG 1.4.1): the table beside it holds every value (QG-16). Axis numbers
// are formatted in ro-RO (QG-07); axis and category text arrive already translated. Colours are token variables, so
// light and dark follow the theme. A series with no point shows the empty text instead of an axis.
import { axisTicks } from '@reps/shared/chart';
import { addDays, isoWeekday, type CivilDate } from '@reps/shared/time';
import { useEffect, useRef, useState, type ReactElement, type RefObject } from 'react';
import { LOCALE, t } from '@reps/i18n';

export type ChartPoint = {
  /** The category text of the point, already formatted (for example "7 dec."). */
  label: string;
  value: number;
  /** The civil date of the point (YYYY-MM-DD); with `range` it places the point on the time axis. */
  date?: string;
};

export interface LineChartProps {
  /** What the chart shows; names the figure and the table. Already translated. */
  title: string;
  /** Header of the category column and the horizontal axis text. */
  xLabel: string;
  /** Header of the value column and the vertical axis text, unit included. */
  yLabel: string;
  points: ReadonlyArray<ChartPoint>;
  /** The chosen period: the horizontal axis covers all of it, not only the days that have a point. */
  range?: { from: string; to: string; fromLabel: string; toLabel: string };
  /** Digits after the decimal comma on the axis and in the table. */
  fractionDigits?: number;
  /** A tint between the line and the horizontal axis. */
  area?: boolean;
  /** With a `range` of at most 7 days: one weekday mark per day instead of the two period ends. */
  weekdayTicks?: boolean;
}

/** The width drawn before the box is measured. */
const FALLBACK_WIDTH = 320;
const HEIGHT = 180;
const DAY_MS = 86_400_000;
const PAD = { left: 52, right: 12, top: 12, bottom: 28 };
const FONT = 13;

/** The figure's width in CSS px: the drawing is made at that size, so its text is not scaled with the screen. */
function useWidth(ref: RefObject<HTMLElement | null>, drawn: boolean): number {
  const [width, setWidth] = useState(FALLBACK_WIDTH);
  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const next = Math.round(entry?.contentRect.width ?? 0);
      if (next > 0) setWidth(next);
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [ref, drawn]);
  return width;
}

export function LineChart({
  title,
  xLabel,
  yLabel,
  points,
  range,
  fractionDigits = 0,
  area,
  weekdayTicks,
}: LineChartProps): ReactElement {
  const finite = points.filter((p) => Number.isFinite(p.value));
  const box = useRef<HTMLElement>(null);
  const WIDTH = useWidth(box, finite.length > 0);
  if (finite.length === 0) {
    return (
      <figure className="chart chart--empty">
        <figcaption className="chart__title">{title}</figcaption>
        <p className="chart__empty">{t('chart.empty')}</p>
      </figure>
    );
  }
  const format = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: fractionDigits });
  const values = finite.map((p) => p.value);
  const ticks = axisTicks(Math.min(...values), Math.max(...values), 10 ** -fractionDigits);
  const min = ticks[0] ?? 0;
  const max = ticks[ticks.length - 1] ?? 1;
  const innerW = WIDTH - PAD.left - PAD.right;
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const start = range ? Date.parse(range.from) : 0;
  const span = range ? Date.parse(range.to) - start : 0;
  const x = (i: number): number => {
    const date = finite[i]?.date;
    if (date !== undefined && span > 0) return PAD.left + ((Date.parse(date) - start) / span) * innerW;
    return PAD.left + (finite.length === 1 ? innerW / 2 : (i * innerW) / (finite.length - 1));
  };
  const y = (v: number): number => PAD.top + innerH - ((v - min) / (max - min)) * innerH;
  const path = finite.map((p, i) => `${i === 0 ? 'M' : 'L'}${x(i).toFixed(1)} ${y(p.value).toFixed(1)}`).join(' ');
  // The axis ends: the chosen period's, else the first and the last point's.
  const viewBox = `0 0 ${WIDTH} ${HEIGHT}`;
  const single = !range && finite.length === 1;
  const first = range?.fromLabel ?? finite[0]?.label;
  const last = range?.toLabel ?? (finite.length > 1 ? finite[finite.length - 1]?.label : undefined);

  const days =
    weekdayTicks && range && span > 0 && span <= 6 * DAY_MS
      ? Array.from({ length: span / DAY_MS + 1 }, (_, i) => addDays(range.from as CivilDate, i))
      : null;

  return (
    <figure ref={box} className="chart">
      <figcaption className="chart__title">{title}</figcaption>
      <svg className="chart__svg" viewBox={viewBox} width="100%" aria-hidden="true" focusable="false">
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
              fontSize={FONT}
              style={{ fill: 'var(--muted)' }}
            >
              {format.format(tick)}
            </text>
          </g>
        ))}
        {area && finite.length > 1 ? (
          <path
            d={[
              path,
              `L${x(finite.length - 1).toFixed(1)} ${PAD.top + innerH}`,
              `L${x(0).toFixed(1)} ${PAD.top + innerH}`,
              'Z',
            ].join(' ')}
            style={{ fill: 'var(--brand)', opacity: 0.12 }}
          />
        ) : null}
        <path d={path} fill="none" strokeWidth={2} strokeLinejoin="round" style={{ stroke: 'var(--brand)' }} />
        {finite.map((p, i) => (
          <circle key={i} cx={x(i)} cy={y(p.value)} r={3} style={{ fill: 'var(--brand)' }} />
        ))}
        {days?.map((day) => (
          <text
            key={day}
            x={PAD.left + ((Date.parse(day) - start) / span) * innerW}
            y={HEIGHT - 8}
            textAnchor="middle"
            fontSize={FONT}
            style={{ fill: 'var(--muted)' }}
          >
            {t(`charts.weekday.${isoWeekday(day)}`)}
          </text>
        ))}
        {!days && first ? (
          <text
            x={single ? x(0) : PAD.left}
            y={HEIGHT - 8}
            textAnchor={single ? 'middle' : 'start'}
            fontSize={FONT}
            style={{ fill: 'var(--muted)' }}
          >
            {first}
          </text>
        ) : null}
        {!days && last ? (
          <text x={WIDTH - PAD.right} y={HEIGHT - 8} textAnchor="end" fontSize={FONT} style={{ fill: 'var(--muted)' }}>
            {last}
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
