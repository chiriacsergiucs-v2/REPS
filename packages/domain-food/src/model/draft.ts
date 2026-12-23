// Draft lines of a described meal (Task 265, PT-517; F-043): the proposals of `food_match_text` (C-FO-80) as editable,
// client-side label drafts. Nothing is chosen or filled in for the person: a matched line has no product until one is
// picked, the portion starts empty, and an unknown value stays unknown (BR-008). Nothing is stored; a line becomes an
// entry only after the person confirms it (saved through the idempotent `food_save_entry`).
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, IanaZone } from '@reps/shared/time';
import { catalogDraft, type CatalogProduct } from './catalog.ts';
import type { LabelEntryInput } from './types.ts';
import { validateFoodEntryInput, type LabelEntryDraft } from './validate.ts';

/** The bound of `food_match_text` in characters; the database refuses more (C-FO-80). */
export const DESCRIPTION_MAX_LENGTH = 500;

export type TextMatch = {
  /** One per matched word, in the order written; never an empty product list. */
  lines: { word: string; products: CatalogProduct[] }[];
  /** The words with no product. */
  unmatched: string[];
};

export type DraftLine = {
  key: string;
  word: string;
  /** The products matched for the word; empty on a line the person adds by hand. */
  candidates: CatalogProduct[];
  /** The product the person picked, else null. */
  product: CatalogProduct | null;
  draft: LabelEntryDraft;
};

const handDraft = (foodName: string, journalDate: CivilDate, entryZone: IanaZone): LabelEntryDraft => ({
  route: 'manual',
  foodName,
  labelEnergyValue: '',
  energyUnit: null,
  basis: null,
  preparationState: 'not_stated',
  weighedPrepared: false,
  portionQuantity: '',
  portionMeasure: null,
  journalDate,
  entryZone,
  copiedFrom: null,
});

/** `run` numbers the matching, so the keys of two matchings never meet. */
export function proposedLines(match: TextMatch, run: number, date: CivilDate, zone: IanaZone): DraftLine[] {
  return match.lines.map(({ word, products }, index) => ({
    key: `${run}-${index}`,
    word,
    candidates: products,
    product: null,
    draft: handDraft('', date, zone),
  }));
}

/** A line for a word with no match: the person types its values; saved with route `manual`. */
export function manualLine(word: string, run: number, date: CivilDate, zone: IanaZone): DraftLine {
  return { key: `${run}-m-${word}`, word, candidates: [], product: null, draft: handDraft(word, date, zone) };
}

/** The line with the picked product's values (route `catalog`); the typed portion is kept. */
export function chooseProduct(line: DraftLine, product: CatalogProduct): DraftLine {
  const { journalDate, entryZone, portionQuantity } = line.draft;
  const draft = catalogDraft(product, journalDate as CivilDate, entryZone as IanaZone);
  return { ...line, product, draft: { ...draft, portionQuantity } };
}

/** A matched line that still waits for the person's choice of product. */
export const needsProduct = (line: DraftLine): boolean => line.candidates.length > 0 && line.product === null;

export type ConfirmedLine = { key: string; input: LabelEntryInput };

/** The inputs of every line on the meal's date, or the keys of the lines that cannot be saved as they are. */
export function confirmLines(lines: ReadonlyArray<DraftLine>, journalDate: string): Result<ConfirmedLine[], string[]> {
  const inputs: ConfirmedLine[] = [];
  const blocked: string[] = [];
  for (const line of lines) {
    const checked = needsProduct(line) ? null : validateFoodEntryInput({ ...line.draft, journalDate });
    if (checked?.ok && checked.value.route !== 'energy_only') inputs.push({ key: line.key, input: checked.value });
    else blocked.push(line.key);
  }
  return blocked.length > 0 || inputs.length === 0 ? err(blocked) : ok(inputs);
}
