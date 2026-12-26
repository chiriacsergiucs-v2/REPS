// Typed, pasted or dictated ingredient lines into proposed rows (Task 441, PT-830; PF-058). Nothing is guessed: a line
// is resolved only when it holds an amount in g or kg and a name that equals exactly one of the client's own foods per
// 100 g (case, diacritics and spacing aside). Anything else stays unresolved, with what was read and nothing more. The
// client confirms every row; this only proposes. Grams of kg are exact (no rounding). Pure (EN-4).
import { compareDecimals, multiplyDecimals, parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';

/** A proposed row: the line as written; `foodId` and `grams` are null where they were not recognised. */
export type ProposedLine = { text: string; foodId: Uuid | null; grams: Decimal | null };

export type LineFood = { id: Uuid; name: string };

const UNIT = '(kg|kilograme|kilogramă|kilogram|grame|gram|gr|g)';
const NUMBER = '(\\d+(?:[.,]\\d+)?)';
const AMOUNT_FIRST = new RegExp(`^${NUMBER}\\s*(?:de\\s+)?${UNIT}(?![\\p{L}])\\.?\\s*(?:de\\s+)?(.+)$`, 'iu');
const AMOUNT_LAST = new RegExp(`^(.+?)([\\s,:–-]+)${NUMBER}\\s*(?:de\\s+)?${UNIT}$`, 'iu');
// "sare 2-3 g" is a range, not 3 g of "sare 2": no amount is read from it.
const RANGE_HEAD = /\d\s*[-–]\s*$/;
// "1.000 g" may mean one thousand or one: left unresolved.
const AMBIGUOUS = /^\d{1,3}\.\d{3}$/;

const fold = (value: string): string =>
  value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

function gramsOf(amount: string, unit: string): Decimal | null {
  if (AMBIGUOUS.test(amount)) return null;
  const read = parseDecimalRo(amount);
  if (!read.ok || compareDecimals(read.value, '0' as Decimal) <= 0) return null;
  return unit.toLowerCase().startsWith('k') ? multiplyDecimals(read.value, '1000' as Decimal) : read.value;
}

/** One row per non-empty line, in the order written. */
export function parseIngredientLines(typed: string, foods: ReadonlyArray<LineFood>): ProposedLine[] {
  return typed.split(/\r?\n/).flatMap((raw) => {
    const text = raw.trim();
    if (text === '') return [];
    // A list marker and a closing full stop (dictation adds one) are not part of the ingredient.
    const body = text.replace(/^(?:[-*•]|\d+[.)](?=\s))\s*/, '').replace(/[.;,]+$/, '');
    const first = AMOUNT_FIRST.exec(body);
    const last = first ? null : AMOUNT_LAST.exec(body);
    const [amount, unit, name] = first ? [first[1], first[2], first[3]] : [last?.[3], last?.[4], last?.[1]];
    const range = last !== null && RANGE_HEAD.test(`${last[1]}${last[2]}`);
    const wanted = fold(name ?? body);
    const matches = foods.filter((food) => fold(food.name) === wanted);
    return [
      {
        text,
        foodId: matches.length === 1 ? (matches[0]?.id ?? null) : null,
        grams: amount && unit && !range ? gramsOf(amount, unit) : null,
      },
    ];
  });
}
