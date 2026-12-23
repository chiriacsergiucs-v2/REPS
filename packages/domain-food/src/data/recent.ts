// The caller's latest saved entries (Task 263, PT-515; F-102; contract C-FO-79): `food_recent_entries`, an rpc (POST).
// The database decides whose rows answer and applies the health consent (ADR-044).
import { callFunction, readError } from '@reps/backend';
import { err, ok, type Result } from '@reps/shared/result';
import type { FoodEntry } from '../model/types.ts';
import { toEntry, type EntryRow, type ReadError } from './index.ts';

/** How many entries the "recent" tab asks for (the database allows 1 to 50). */
export const RECENT_LIMIT = 20;

export interface FoodRecent {
  getRecentEntries(): Promise<Result<FoodEntry[], ReadError>>;
}

export const foodRecent: FoodRecent = {
  async getRecentEntries() {
    const outcome = await callFunction('food_recent_entries', { p_limit: RECENT_LIMIT });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    const body = outcome.body as { ok: true; value: { entries: EntryRow[] } } | { ok: false; error: { kind: string } };
    if (body.ok) return ok(body.value.entries.map(toEntry));
    return err({ kind: body.error.kind === 'unauthenticated' ? 'unauthenticated' : 'unconfirmed' });
  },
};
