// Note, comment and cue text rules (BR-028, BR-030, BR-031): non-empty after trimming; the server checks the same and
// stores the trimmed text. Upper bound (OPEN-401, owner answer 2026-12-15): a preparation note and a client comment hold
// at most 2,000 characters after trimming, counted as Unicode code points like SQL char_length (Tasks 124, 126). The
// bound refuses, never clamps (ADR-012). Session notes have no bound here yet (out of scope of Tasks 124 and 126).
import type { Connection } from '../../consent/index.ts';

/** OPEN-401: the upper bound of a note, comment or cue, in code points after trimming. */
export const TEXT_MAX_LENGTH = 2000;

/** The length of a text as SQL char_length counts it on a UTF-8 database: one per code point. */
export function codePointLength(text: string): number {
  return [...text].length;
}

export type TextCheck = { kind: 'ok'; text: string } | { kind: 'empty' } | { kind: 'too_long'; max: number };

/** The trimmed text to send, or why it cannot be sent; `max` is the bound in code points, or none. */
export function checkText(raw: string, max?: number): TextCheck {
  const trimmed = raw.trim();
  if (trimmed === '') return { kind: 'empty' };
  if (max !== undefined && codePointLength(trimmed) > max) return { kind: 'too_long', max };
  return { kind: 'ok', text: trimmed };
}

/** The text to send, or null while it is empty after trimming (the action stays aria-disabled, T-107). */
export function sendableText(raw: string): string | null {
  const trimmed = raw.trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * The audience of a client's comment (D-327, AC-F069-05): the names of the trainers the client shares workouts with
 * now, from the server-confirmed connections (C-CO-07); empty means "only you".
 */
export function commentAudience(connections: ReadonlyArray<Connection>): string[] {
  return connections
    .filter((c) => c.myPosition === 'client' && c.grants.workouts.state === 'shared')
    .map((c) => c.trainerName ?? c.trainerEmail);
}
