// Starter routine links (Task 1041; F-066 Save a starter routine from a link). A trainer's link shows the latest version
// of one plan to a signed-in account that holds it; saving makes a personal routine and no tie to the trainer. Opening a
// link writes nothing. The database decides everything (ADR-009).
import {
  callFunction,
  query,
  readError,
  runCommand,
  type CommandError,
  type ReadError,
  type RunOptions,
} from '@reps/backend';
import type { NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';

export type StarterLink = { planId: Uuid; token: string };
export type StarterRoutine = {
  name: string;
  version: number;
  /** The reader is the trainer who made the link. */
  own: boolean;
  /** The reader already saved a copy. */
  saved: boolean;
  exercises: { name: string; sets: number; reps: number }[];
};
export type StarterSaveError = NotFound | StaleRevision<null>;
type Opts = Pick<RunOptions, 'operationId' | 'accountId'>;

export interface StarterLinks {
  /** The links of the signed-in trainer, one per plan at most. */
  listStarterLinks(input: { trainerId: AccountId }): Promise<Result<StarterLink[], ReadError>>;
  /** Answers the plan's link, made on the first call. */
  createStarterLink(input: { planId: Uuid }, opts: Opts): Promise<Result<StarterLink, CommandError<NotFound>>>;
  /** The link stops working; copies already saved stay. */
  deleteStarterLink(input: { planId: Uuid }, opts: Opts): Promise<Result<{ planId: Uuid }, CommandError<NotFound>>>;
  /** What the link shows; `not_found` for an unknown or removed link. */
  getStarterRoutine(input: { token: string }): Promise<Result<StarterRoutine, ReadError | NotFound>>;
  /** Saves the version the person reviewed; `stale_revision` when the trainer has a newer one. */
  saveStarterRoutine(
    input: { token: string; version: number },
    opts: Opts,
  ): Promise<Result<{ routineId: Uuid }, CommandError<StarterSaveError>>>;
}

/** The shape the database issues (`coaching_starter_links.token`). */
export const isStarterToken = (value: string): boolean => /^[A-Za-z0-9_-]{22}$/.test(value);

/** The token of a pasted link, or of the token alone; null when the text holds none. */
export function starterTokenFrom(text: string): string | null {
  const last =
    text
      .trim()
      .replace(/[?#].*$/, '')
      .replace(/\/+$/, '')
      .split('/')
      .at(-1) ?? '';
  return isStarterToken(last) ? last : null;
}

export const starterLinks: StarterLinks = {
  async listStarterLinks({ trainerId }) {
    const rows = await query<StarterLink>('coaching_starter_links', 'planId:plan_id, token', { trainer_id: trainerId });
    return rows.ok ? ok(rows.value) : err(readError(rows.error));
  },
  createStarterLink: ({ planId }, opts) =>
    runCommand<StarterLink, NotFound>('coaching_create_starter_link', { p_plan_id: planId }, opts),
  deleteStarterLink: ({ planId }, opts) =>
    runCommand<{ planId: Uuid }, NotFound>('coaching_delete_starter_link', { p_plan_id: planId }, opts),
  async getStarterRoutine({ token }) {
    const outcome = await callFunction('coaching_get_starter_routine', { p_token: token });
    if (outcome.kind !== 'answer') return err(readError(outcome));
    return outcome.body as Result<StarterRoutine, ReadError | NotFound>;
  },
  saveStarterRoutine: ({ token, version }, opts) =>
    runCommand<{ routineId: Uuid }, StarterSaveError>(
      'coaching_save_starter_routine',
      { p_token: token, p_version: version },
      opts,
    ),
};
