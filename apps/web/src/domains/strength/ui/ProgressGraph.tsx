// CMP-188 ProgressLine on SCR-060 (F-097; ADR-029, D-496, D-501; design-system §10): one point per confirmed session at
// the heaviest set load of the exercise, drawn as inline SVG with no charting library. Every point is a button named by
// its date and load and a table of the same points follows the graph (the text alternative). Sets in both units are
// plotted in one unit by display conversion only (BR-015): the unit of the points when they share one, else kilograms.
// The y axis starts at the lowest plotted load, not at zero. Points are spaced evenly in date order.
import type { ReactElement } from 'react';
import { formatDecimal, t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { CivilDate } from '@reps/shared/time';
import { convertLoad, type LoadUnit, type ProgressPoint } from '@reps/domain-strength/model';
import { shortDate } from './shared.tsx';
import './strength.css';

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
    <section className="strength__progress" aria-labelledby="exercise-progress-title">
      <h2 id="exercise-progress-title">{t('exerciseHistory.progress')}</h2>
      <p className="strength__progress-axis">{t('exerciseHistory.progressAxis', { unit })}</p>
      <div className="strength__progress-plot">
        <svg viewBox={VIEW_BOX} aria-hidden="true" focusable="false">
          <line className="strength__progress-grid" x1={PAD_X} x2={W - PAD_X} y1={H - PAD_Y} y2={H - PAD_Y} />
          <polyline
            className="strength__progress-line"
            fill="none"
            points={nums.map((n, i) => `${x(i)},${y(n)}`).join(' ')}
          />
          {(span === 0 ? [hi] : [hi, lo]).map((n) => (
            <text key={n} className="strength__progress-value" x={0} y={y(n) - 8}>
              {formatDecimal(String(n) as Decimal)}
            </text>
          ))}
          {nums.map((n, i) => (
            <circle key={plotted[i]?.point.sessionId} className="strength__progress-dot" cx={x(i)} cy={y(n)} r={4} />
          ))}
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
      <details>
        <summary>{t('exerciseHistory.progressTable')}</summary>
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
                <td>{shortDate(p.sessionDate, today)}</td>
                <td>{loadText(p)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
