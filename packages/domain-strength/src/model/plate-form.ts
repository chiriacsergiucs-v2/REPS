// The typed form of the plate calculator (SCR-025, CMP for C-ST-18/19), shared by the web and the native screens. No
// default bar mass or plate set (D-331). It answers message keys, never text: each client passes them to `t()`.
import { inputText, parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import { err, ok } from '@reps/shared/result';
import { computePlateBreakdown, parsePairCount } from './plates.ts';
import type { Equipment, LoadUnit } from './types.ts';

export type PlatePairDraft = { mass: string; pairs: string };
export type PlateForm = {
  unit: LoadUnit | null;
  bar: string;
  collars: 'yes' | 'no' | null;
  collarMass: string;
  pairs: PlatePairDraft[];
  target: string;
};

/** The form as it opens: the saved equipment, else empty; the target is the set's. */
export const plateFormOf = (
  equipment: Equipment | null,
  initialTarget: { value: string; unit: LoadUnit | null },
): PlateForm => ({
  unit: equipment?.unit ?? initialTarget.unit,
  bar: equipment?.barMass ? inputText(equipment.barMass) : '',
  collars: equipment?.barMass ? (equipment.collarsCounted ? 'yes' : 'no') : null,
  collarMass: equipment?.collarMass ? inputText(equipment.collarMass) : '',
  pairs: equipment?.platePairs.map((p) => ({ mass: inputText(p.mass), pairs: String(p.pairs) })) ?? [],
  target: initialTarget.value,
});

const read = (raw: string): Decimal | null => {
  const parsed = parseDecimalRo(raw);
  return parsed.ok ? parsed.value : null;
};

/** The typed equipment and its breakdown, or the message key of the first thing that is missing or wrong. */
export function calculatePlates({ unit, bar, collars, collarMass, pairs, target }: PlateForm) {
  const barMass = read(bar);
  if (!unit || !barMass) return err('plates.barRequired' as const);
  // Unanswered is not "no": it is neither calculated nor saved.
  if (collars === null) return err('plates.collarsRequired' as const);
  const collarValue = collars === 'yes' ? read(collarMass) : null;
  if (collars === 'yes' && !collarValue) return err('form.number' as const);
  const platePairs = pairs.map((p) => ({ mass: read(p.mass), pairs: parsePairCount(p.pairs) }));
  if (platePairs.length === 0) return err('plates.noPairs' as const);
  if (platePairs.some((p) => !p.mass || p.pairs === null)) return err('form.number' as const);
  const targetValue = read(target);
  if (!targetValue) return err('form.number' as const);
  const equipment = {
    unit,
    barMass,
    collarsCounted: collars === 'yes',
    collarMass: collarValue,
    platePairs: platePairs.map((p) => ({ mass: p.mass as Decimal, pairs: p.pairs as number })),
  };
  const computed = computePlateBreakdown({ target: targetValue, targetUnit: unit, equipment });
  if (!computed.ok) {
    return err(computed.error.code === 'mixed_units' ? ('plates.mixedUnits' as const) : ('form.number' as const));
  }
  return ok({ equipment, result: computed.value });
}
