// CMP-188 ProgressLine on SCR-060 (F-097; ADR-029, D-496, D-501; design-system §10): one point per confirmed session at
// the heaviest set load of the exercise, drawn as inline SVG with no charting library. Every point is a button named by
// its date and load and a table of the same points follows the graph (the text alternative). Sets in both units are
// plotted in one unit by display conversion only (BR-015): the unit of the points when they share one, else kilograms.
// The y axis starts at the lowest plotted load, not at zero. Points are spaced evenly in date order.
import type { ReactElement } from 'react';
import { formatDecimal, t } from '../../../platform/i18n/index.ts';
import type { Decimal } from '../../../shared/decimal.ts';
import type { CivilDate } from '../../../shared/time.ts';
import { convertLoad, type LoadUnit, type ProgressPoint } from '../model/index.ts';
import { shortDate } from './shared.tsx';

const W = 320;
const H = 160;
const PAD_X = 28;
const PAD_Y = 24;
const VIEW_BOX = `0 0 ${W} ${H}`;
const loadText = (p: ProgressPoint): string => `${formatDecimal(p.loadValue)} ${p.loadUnit}`;

export function ProgressGraph({
  points,
  today,
  onOpen,
}: {
  points: ReadonlyArray<ProgressPoint>;
  today: CivilDate;
  onOpen(sessionId: string): void;
}): ReactElement | null {
  if (points.length === 0) return null;
  const unit: LoadUnit = points.every((p) => p.loadUnit === points[0]?.loadUnit) ? (points[0]?.loadUnit ?? 'kg') : 'kg';
  const plotted = points.map((p) => ({
    point: p,
    value: p.loadUnit === unit ? p.loadValue : (convertLoad(p.loadValue, p.loadUnit, unit) as Decimal),
  }));
  const nums = plotted.map((p) => Number(p.value));
  const lo = Math.min(...nums);
  const hi = Math.max(...nums);
  const span = hi - lo;
  const x = (i: number): number => (points.length === 1 ? W / 2 : PAD_X + (i * (W - 2 * PAD_X)) / (points.length - 1));
  const y = (n: number): number => (span === 0 ? H / 2 : H - PAD_Y - ((n - lo) * (H - 2 * PAD_Y)) / span);
  // A target never overlaps its neighbour: with many sessions it narrows from 44 px to the spacing between points.
  const width = points.length === 1 ? '44px' : `min(44px, ${((W - 2 * PAD_X) / (points.length - 1) / W) * 100}%)`;
  const label = (p: ProgressPoint): string =>
    t('exerciseHistory.recordAt', {
      value: loadText(p),
      date: shortDate(p.sessionDate, today),
    });
  return (
    <section className="card strength__progress" aria-labelledby="exercise-progress-title">
      <h2 id="exercise-progress-title">{t('exerciseHistory.progress')}</h2>
      <p className="strength__progress-axis">{t('exerciseHistory.progressAxis', { unit })}</p>
      <div className="strength__progress-plot">
        <span className="strength__progress-y strength__progress-y--max num" aria-hidden="true">
          {formatDecimal(plotted[nums.indexOf(hi)]?.value ?? ('0' as Decimal))}
        </span>
        <span className="strength__progress-y strength__progress-y--min num" aria-hidden="true">
          {formatDecimal(plotted[nums.indexOf(lo)]?.value ?? ('0' as Decimal))}
        </span>
        <svg viewBox={VIEW_BOX} preserveAspectRatio="none" aria-hidden="true" focusable="false">
          <line
            className="strength__progress-grid"
            x1={PAD_X}
            x2={W - PAD_X}
            y1={H - PAD_Y}
            y2={H - PAD_Y}
            vectorEffect="non-scaling-stroke"
          />
          <polyline
            className="strength__progress-line"
            fill="none"
            points={nums.map((n, i) => `${x(i)},${y(n)}`).join(' ')}
            vectorEffect="non-scaling-stroke"
          />
        </svg>
        {plotted.map(({ point }, i) => (
          <button
            key={point.sessionId}
            type="button"
            className="strength__progress-point"
            style={{ left: `${(x(i) / W) * 100}%`, top: `${(y(nums[i] ?? 0) / H) * 100}%`, width }}
            aria-label={label(point)}
            onClick={() => {
              onOpen(point.sessionId);
            }}
          />
        ))}
      </div>
      <p className="strength__progress-dates num" aria-hidden="true">
        <span>{shortDate(points[0]?.sessionDate ?? today, today)}</span>
        {points.length > 1 ? <span>{shortDate(points[points.length - 1]?.sessionDate ?? today, today)}</span> : null}
      </p>
      <table className="strength__progress-table" aria-labelledby="exercise-progress-title">
        <thead>
          <tr>
            <th scope="col">{t('exerciseHistory.progressDate')}</th>
            <th scope="col">{t('exerciseHistory.progressLoad')}</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.sessionId}>
              <td className="num">{shortDate(p.sessionDate, today)}</td>
              <td className="num">{loadText(p)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
