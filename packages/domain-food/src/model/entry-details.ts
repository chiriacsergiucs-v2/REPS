// The optional meal and time of a food entry as a form holds them (Task 204; ADR-036; F-036, F-038, F-103). The time is a
// wall-clock 'HH:MM' on the entry's journal date in its zone (ADR-013); it never changes that date. Only what differs
// from the saved entry is sent, so an untouched value is never written over.
import type { IanaZone, CivilDate, Instant } from '@reps/shared/time';
import { instantsAt, parseCivilDate, wallClock } from '@reps/shared/time';
import type { Invalid } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { FoodEntry } from './types.ts';

export type EntryDetailsDraft = { mealSlotId: Uuid | null; time: string };
export type EntryDetails = { mealSlotId?: Uuid | null; eatenAt?: Instant | null };

/** 'HH:MM' of the saved time in the entry's zone; '' when none was entered. */
export const entryTime = (entry: Pick<FoodEntry, 'eatenAt' | 'entryZone'>): string =>
  entry.eatenAt ? wallClock(entry.eatenAt, entry.entryZone).time : '';

/** A time the clock skipped that day is refused (QG-15); in a repeated hour the first of the two is taken. */
export function entryDetails(
  draft: EntryDetailsDraft,
  at: { journalDate: CivilDate; zone: IanaZone; saved?: FoodEntry | null },
): Result<EntryDetails, Invalid<'eatenAt'>> {
  const { saved } = at;
  const out: EntryDetails = {};
  if (draft.mealSlotId !== (saved?.mealSlotId ?? null)) out.mealSlotId = draft.mealSlotId;
  const before = saved ? entryTime(saved) : '';
  // An unchanged time keeps its instant only on the same date in the same zone; a replacement may be in another zone.
  const samePlace = saved?.journalDate === at.journalDate && saved.entryZone === at.zone;
  if (draft.time === before && (draft.time === '' || samePlace)) return ok(out);
  if (draft.time === '') return ok({ ...out, eatenAt: null });
  const date = parseCivilDate(at.journalDate);
  const first = date.ok ? instantsAt(date.value, draft.time, at.zone)[0] : undefined;
  return first ? ok({ ...out, eatenAt: first }) : err({ kind: 'invalid', field: 'eatenAt', code: 'bad_time' });
}
