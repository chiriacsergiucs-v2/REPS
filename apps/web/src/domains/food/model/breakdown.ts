// Macro breakdown (Task 81, PT-006; F-017 Food journal day view and daily totals, contracts.md §2.4 C-FO-33). A pure
// model over the owner-only macro totals of Task 77 (`food_day_macro_totals`, C-FO-32, read through `macroSummary`) and
// the energy totals of the day (`food_day_totals`, C-FO-06): grams per macro and each macro's share of the macro
// energy. The share is of the macro energy, never of the stored or declared energy (BR-008: energy is the declared
// value, never a recomputation), and it is never stored.
//
// The energy factor per gram of each macro is the owner's decision D-512 (2026-12-15): protein 4, fat 9, carbohydrate
// 4 kcal/g, the Regulation (EU) No 1169/2011 Annex XIV figures quoted in docs/flow-06/legal-and-privacy.md LEG-24
// (protein, fat) and docs/baseline/Ritm-baseline.md [B:138] (carbohydrate). A caller may pass other factors; the
// default is the recorded set. A day with kJ entries gets no share (D-302, Question 5: no kJ↔kcal conversion), a day
// whose entries lack a macro gets shares only over the macros that have values and says so (`incomplete`), and a
// missing macro is never read as 0 (BR-012). Arithmetic is exact (scaled BigInt), rounding is half away from zero, and
// nothing is clamped or adjusted to sum to 100 (QG-15). Imports only the kernel and this model folder (EN-4).
import type { Decimal } from '../../../shared/decimal.ts';
import { addDecimals, compareDecimals, multiplyDecimals } from './energy.ts';
import { macroSummary, MACRO_KEYS, type DayMacros, type MacroKey, type MacroSummaryLine } from './totals.ts';
import type { DayTotals } from './types.ts';

/** Energy per gram of each macro, in kcal. */
export type EnergyFactors = Readonly<Record<MacroKey, Decimal>>;

/** The factors the owner adopted (D-512): protein 4, fat 9, carbohydrate 4 kcal/g (Regulation 1169/2011 Annex XIV). */
export const MACRO_ENERGY_FACTORS: EnergyFactors = Object.freeze({
  carbohydrate: '4' as Decimal,
  protein: '4' as Decimal,
  fat: '9' as Decimal,
});

/** Why a day has grams but no share. */
export type NoShareReason =
  /** The day has kJ entries; the factors are per kcal and nothing is converted (D-302). */
  | 'kj_entries'
  /** No entry of the day carries any macro. */
  | 'no_macros'
  /** The macros with values add up to no energy (all 0 g), so a share is undefined. */
  | 'zero_energy';

export type MacroShare = {
  macro: MacroKey;
  /** grams × factor, kcal, unrounded. */
  energy: Decimal;
  /** Share of the macro energy in whole percent, half away from zero; the shares are not forced to sum to 100. */
  percent: number;
};

export type MacroBreakdown = {
  /** Grams per macro, as the day summary shows them (C-FO-32 via `macroSummary`). */
  lines: MacroSummaryLine[];
  /** True when some entry of the day lacks a macro: the shares cover only the entries and macros with values. */
  incomplete: boolean;
  shares: { kind: 'shares'; values: MacroShare[] } | { kind: 'no_share'; reason: NoShareReason };
};

const DECIMAL = /^(\d+)(?:\.(\d+))?$/;

/** A non-negative canonical decimal as n / 10^scale. */
function scaled(value: Decimal): { n: bigint; scale: number } {
  const m = DECIMAL.exec(value);
  if (!m) throw new Error('not a non-negative canonical decimal (programming fault)');
  const [, whole = '', frac = ''] = m;
  return { n: BigInt(`${whole}${frac}`), scale: frac.length };
}

/** 100 × part / whole in whole percent, half away from zero (both non-negative, whole > 0), exact. */
function percentOf(part: Decimal, whole: Decimal): number {
  const p = scaled(part);
  const w = scaled(whole);
  const scale = Math.max(p.scale, w.scale);
  const num = 100n * p.n * 10n ** BigInt(scale - p.scale);
  const den = w.n * 10n ** BigInt(scale - w.scale);
  return Number((2n * num + den) / (2n * den));
}

/**
 * C-FO-33: the macro breakdown of one day. `null` for a day with no entries (AC-F017-05: "No entries", no macro rows).
 * `factors` defaults to the owner's recorded factors (D-512).
 */
export function macroBreakdown(
  day: DayMacros,
  totals: DayTotals,
  factors: EnergyFactors = MACRO_ENERGY_FACTORS,
): MacroBreakdown | null {
  const lines = macroSummary(day);
  if (lines.length === 0) return null;
  const incomplete = lines.some((line) => line.entriesWithout > 0);
  const known = lines.filter((line): line is MacroSummaryLine & { total: Decimal } => line.total !== null);
  const noShare = (reason: NoShareReason): MacroBreakdown => ({
    lines,
    incomplete,
    shares: { kind: 'no_share', reason },
  });

  if (known.length === 0) return noShare('no_macros');
  if (totals.lines.some((line) => line.unit === 'kJ' && line.entryCount > 0)) return noShare('kj_entries');

  const energies = known.map((line) => ({
    macro: line.macro,
    energy: multiplyDecimals(line.total, factors[line.macro]),
  }));
  const whole = energies.reduce((acc, e) => addDecimals(acc, e.energy), '0' as Decimal);
  if (compareDecimals(whole, '0' as Decimal) === 0) return noShare('zero_energy');
  const values = MACRO_KEYS.flatMap((macro) => {
    const found = energies.find((e) => e.macro === macro);
    return found ? [{ macro, energy: found.energy, percent: percentOf(found.energy, whole) }] : [];
  });
  return { lines, incomplete, shares: { kind: 'shares', values } };
}
