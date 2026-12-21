// What every strength screen gets from the shell, and the text helpers they share. Every visible string goes through
// t() (QG-07, ADR-014); decimals are formatted exactly in ro-RO (D-408), never through a float.
import { useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { formatDecimal, pluralText, shortDate, t, type MessageKey } from '@reps/i18n';
import { operationIdFor, pendingKey, settlePending, type CommandError } from '@reps/backend';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import type { CivilMonth, IanaZone, Instant } from '@reps/shared/time';
import type { StrengthData } from '@reps/domain-strength/data';
import type {
  DraftSet,
  LoadUnit,
  PerformedSet,
  SessionBlock,
  SetProblem,
  StrengthError,
  WorkoutDraft,
} from '@reps/domain-strength/model';

/** In-app paths of the strength routes, built by src/app from its route constants (UI-D02). */
export interface StrengthNav {
  workouts: string;
  active: string;
  session(id: Uuid): string;
  /** Null when F-055 is not enabled: the history of one exercise (SCR-060). */
  exerciseHistory?: ((id: Uuid) => string) | null;
  /** Null when F-054 is not enabled: the reassign screen of one exercise (SCR-070). */
  reassign?: ((id: Uuid) => string) | null;
  /** Null when F-045 is not enabled. */
  calendar: ((month?: CivilMonth) => string) | null;
  /** Null when F-060 is not enabled. */
  exportPath: string | null;
  /** Null when F-023 is not enabled: the import offer on SCR-020 (UIAC-SCR020-03). */
  importPath?: string | null;
  href(path: string): string;
  go(path: string, options?: { replace?: boolean }): void;
}

/** The optional features of the strength screens (each is enabled by its feature constant in src/app). */
export type StrengthFeatures = {
  plates: boolean;
  restTimer: boolean;
  reminder: boolean;
  rename: boolean;
};

/**
 * F-046 superset grouping (Task 237): the parts a build injects only when the feature is enabled, so a build without it
 * carries none of their code (T-201; screens-strength.tsx). The screens work without them.
 */
export interface SupersetParts {
  /** Menu items that group an exercise of the draft with another one, or take it out of its group. */
  menuItems(input: {
    draft: WorkoutDraft;
    exerciseId: Uuid;
    persist: (next: WorkoutDraft) => Promise<boolean>;
  }): ReadonlyArray<{ label: string; onSelect: () => void }>;
  /** The group a new set of the exercise joins (its saved sets' group), if any. */
  groupOf(draft: WorkoutDraft, exerciseId: Uuid): Uuid | undefined;
  /** The group label shown with an exercise of the draft; renders nothing when it is not grouped. */
  Cue: ComponentType<{ draft: WorkoutDraft; exerciseId: Uuid }>;
  /** One group of the session view: its sets together, in the performed order. */
  Block: ComponentType<{
    block: Extract<SessionBlock, { kind: 'superset' }>;
    /** `text` is the set line to show (the exercise first, inside a group). */
    renderSet: (set: PerformedSet, text: string) => ReactElement;
  }>;
}

/** F-049 warm-up marking (Task 240); injected like SupersetParts. */
export interface WarmupParts {
  /** The toggle on a set row of the active workout. */
  Toggle: ComponentType<{ set: DraftSet; onChange: (isWarmup: boolean) => void }>;
  /** The marker of a warm-up set in the draft and in the history; renders nothing for another set. */
  Marker: ComponentType<{ set: { isWarmup?: boolean } }>;
}

export interface StrengthContext {
  data: StrengthData;
  accountId: AccountId;
  nav: StrengthNav;
  now: () => Instant;
  zone: IanaZone;
  online: boolean;
  features: StrengthFeatures;
  /**
   * SM-3 row 18 (D-486): the server answered `unauthenticated`. The shell ends the session on this device and opens
   * SCR-001 with the expired-session banner, returning here after sign-in; the workout draft stays on the device.
   */
  sessionEnded: () => void;
  /**
   * The client's unread trainer notes by session id (C-CH-13, D-463), filled by the shell when F-022 is built; absent
   * otherwise. A failed read answers an empty map: the indicator is a passive hint and never blocks a screen.
   */
  unreadNotes?: (() => Promise<ReadonlyMap<string, number>>) | undefined;
  /**
   * F-054 (Task 245): the number of trainer notes on each of the client's own sessions (C-CH-03, read in the database), for
   * the sessions named; filled by the shell when F-022 is built, absent otherwise. A failed read answers null, so the
   * reassign preview never hides a possible note.
   */
  sessionNoteCounts?: ((sessionIds: ReadonlyArray<Uuid>) => Promise<ReadonlyMap<string, number> | null>) | undefined;
}

const NO_UNREAD: ReadonlyMap<string, number> = new Map();

/** Unread trainer notes per session id; empty until loaded, when the feature is off, or when the read fails. */
export function useUnreadNotes(ctx: StrengthContext): ReadonlyMap<string, number> {
  const [unread, setUnread] = useState<ReadonlyMap<string, number>>(NO_UNREAD);
  const load = ctx.unreadNotes;
  useEffect(() => {
    if (!load) return;
    let live = true;
    void load().then((found) => live && setUnread(found));
    return () => {
      live = false;
    };
  }, [load]);
  return unread;
}

/** "Set 2 · 37,5 kg × 8": the stored value and unit, never converted (BR-015, D-310). */
export function setSummary(set: { loadValue: Decimal; loadUnit: LoadUnit; reps: number }): string {
  return t('set.summary', { load: formatDecimal(set.loadValue), unit: set.loadUnit, reps: String(set.reps) });
}

export { pluralText, shortDate };

export const setsText = (count: number): string => pluralText(t('workouts.sets', { n: String(count) }), count);

/** The message of a set field problem (F-018 E1..E3). */
export function setProblemText(problem: SetProblem): string {
  if (problem.field === 'loadUnit') return t('active.unitRequired');
  if (problem.field === 'loadValue') {
    return problem.code === 'negative' ? t('active.loadNotNegative') : t('form.number');
  }
  return problem.code === 'below_one'
    ? t('active.repsMin')
    : problem.code === 'not_integer'
      ? t('active.repsInteger')
      : t('form.number');
}

/**
 * The strength message of the command errors every write shares (offline, unconfirmed, unauthenticated, consent
 * required), or null for a kind the screen maps itself. Each screen's mapper asks this first, so the copies cannot
 * disagree; unconfirmed says so, as in food, instead of the generic error.
 */
export function baseCommandMessage(error: { kind: string }): MessageKey | null {
  switch (error.kind) {
    case 'offline':
      return 'error.offlineWrite';
    case 'unconfirmed':
      return 'state.unconfirmed';
    case 'unauthenticated':
      return 'auth.expired';
    case 'consent_required':
      return 'consent.required';
    default:
      return null;
  }
}

/** The message of a command error that has no field of its own. */
export function commandText(error: CommandError<StrengthError>): string {
  return t(baseCommandMessage(error) ?? 'error.generic');
}

/** A stored decimal as editable text: comma decimal mark, no grouping, so it parses back exactly (D-352). */
export const inputText = (value: Decimal): string => value.replace('.', ',');

export const newId = (): Uuid => crypto.randomUUID() as Uuid;

/** An inline problem message (announced; never colour alone, the Reps design-system artifact). */
export function Problem({ text }: { text: string | null }): ReactElement | null {
  return text ? (
    <p className="field__error" role="alert">
      {text}
    </p>
  ) : null;
}

/**
 * Sends one strength command with the operation id held for this intent: a retry of the same input after an
 * unconfirmed answer reuses the id, so the server keeps one record (BR-019, A3-12); any definitive answer forgets it.
 */
export async function sendOnce<T, E extends { kind: string }>(
  accountId: AccountId,
  command: string,
  payload: unknown,
  send: (opts: { operationId: OperationId; accountId: AccountId }) => Promise<Result<T, E>>,
): Promise<Result<T, E>> {
  const key = pendingKey(accountId, command);
  const operationId = operationIdFor(key, payload);
  const result = await send({ operationId, accountId });
  settlePending(key, payload, operationId, result.ok ? null : result.error.kind);
  return result;
}
