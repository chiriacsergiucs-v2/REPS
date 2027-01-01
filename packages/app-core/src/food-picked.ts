// The picked-food card of Adaugă aliment (ADR-062), shared by web and mobile: the portion stepper and the portion's
// macros, worked as the portion energy is (BR-007). A macro the food does not carry has no line.
import { computePortionEnergy, MACRO_KEYS, readDecimal, type LabelEntryDraft } from '@reps/domain-food';
import { macroText } from './food.ts';

const STEP = { per_100_g: 10, per_100_ml: 10, per_serving: 1 } as const;

const asNumber = (raw: string): number => Number(readDecimal(raw) ?? Number.NaN);

/** The portion one step up or down; a step that would reach zero leaves it as it is. */
export function stepPortion(raw: string, basis: LabelEntryDraft['basis'], direction: 1 | -1): string {
  const step = basis === null ? 10 : STEP[basis];
  const now = asNumber(raw);
  if (!Number.isFinite(now)) return String(step);
  const next = Math.round((now + direction * step) * 1000) / 1000;
  return next > 0 ? String(next).replace('.', ',') : raw;
}

export function portionMacros(draft: Pick<LabelEntryDraft, 'basis' | 'portionQuantity' | 'macros'>): string[] {
  return MACRO_KEYS.flatMap((macro) => {
    const value = draft.macros?.[`${macro}PerBasis` as const];
    const portion = computePortionEnergy({
      labelEnergyValue: value === undefined ? null : readDecimal(String(value)),
      basis: draft.basis,
      portionQuantity: readDecimal(draft.portionQuantity),
    });
    return portion.ok ? [macroText({ macro, total: portion.value, entriesWithout: 0 })] : [];
  });
}
