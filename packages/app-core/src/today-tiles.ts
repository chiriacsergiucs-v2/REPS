import type { BodyWeight } from '@reps/domain-body';
// The two figures of SCR-010's tiles, formatted; both apps draw them with StatTile.
import { formatDecimal, LOCALE } from '@reps/i18n';
import { tS1 } from '@reps/i18n/screens-s1';
import { compareDecimals, fromUnits, toScaled, type Decimal } from '@reps/shared/decimal';

export type TileTrend = { direction: 'up' | 'down' | 'flat'; text: string };

const direction = (a: Decimal, b: Decimal): TileTrend['direction'] => {
  const order = compareDecimals(a, b);
  return order > 0 ? 'up' : order < 0 ? 'down' : 'flat';
};

const DAY_MONTH = new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'long' });

/** "+0,5 kg față de acum o săptămână"; nothing without an older weight. */
export function weightTileTrend(latest: Decimal, before: BodyWeight | null): TileTrend | undefined {
  if (!before) return undefined;
  const previous = before.weightKg;
  const a = toScaled(latest);
  const b = toScaled(previous);
  const scale = Math.max(a.scale, b.scale);
  const units = a.units * 10n ** BigInt(scale - a.scale) - b.units * 10n ** BigInt(scale - b.scale);
  const delta = formatDecimal(fromUnits(units < 0n ? -units : units, scale));
  const sign = units > 0n ? '+' : units < 0n ? '−' : '';
  return {
    direction: direction(latest, previous),
    text: tS1('today.weight.trend', { delta: sign + delta, date: DAY_MONTH.format(new Date(before.recordedAt)) }),
  };
}

export function volumeTileTrend(current: Decimal, previous: Decimal, unit: string): TileTrend {
  return {
    direction: direction(current, previous),
    text: tS1('today.volume.trend', { value: formatDecimal(previous), unit }),
  };
}
