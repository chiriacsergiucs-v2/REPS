// Fasting (F-092; contracts.md §2.4 C-FO-17..C-FO-21; ADR-025, D-478). Durations only: no target, protocol or advice.
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '../../../shared/errors.ts';
import type { AccountId, Uuid } from '../../../shared/ids.ts';
import { err, ok, type Result } from '../../../shared/result.ts';
import type { Instant } from '../../../shared/time.ts';

export type Fast = { id: Uuid; clientId: AccountId; startedAt: Instant; endedAt: Instant | null; revision: number };
export type FastError =
  | Invalid<'startedAt' | 'endedAt' | 'baseRevision'>
  | { kind: 'already_open'; current: Fast }
  | { kind: 'end_before_start' }
  | { kind: 'not_open' }
  | NotFound
  | StaleRevision<Fast>
  | CommonCommandError;

/**
 * C-FO-21: whole minutes between the start and the end (the end is `now` for an open fast). An end before the start
 * is an error, never a negative or clamped duration.
 */
export function fastDuration(input: {
  startedAt: Instant;
  endedAt: Instant | null;
  now: Instant;
}): Result<{ minutes: number; open: boolean }, { kind: 'end_before_start' }> {
  const start = Date.parse(input.startedAt);
  const end = Date.parse(input.endedAt ?? input.now);
  if (end < start) return err({ kind: 'end_before_start' });
  return ok({ minutes: Math.floor((end - start) / 60_000), open: input.endedAt === null });
}
