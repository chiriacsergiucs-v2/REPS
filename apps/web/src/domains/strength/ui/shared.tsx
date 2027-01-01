// What every strength screen gets from the shell, and the text helpers they share. Every visible string goes through
// t() (QG-07, ADR-014); decimals are formatted exactly in ro-RO (D-408), never through a float.
import { useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { pluralText, shortDate } from '@reps/i18n';
import { newUuid, pendingKey, runWithPending } from '@reps/backend';
import { Icon } from '../../../ui-kit/index.ts';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import type { CivilMonth, IanaZone, Instant } from '@reps/shared/time';
import type { StrengthData } from '@reps/domain-strength/data';
import type { DraftSet, PerformedSet, SessionBlock, WorkoutDraft } from '@reps/domain-strength/model';
export { baseCommandMessage, commandText, setProblemText, setsText, setSummary } from '@reps/app-core/strength';
export { inputText } from '@reps/shared/decimal';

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
    persist: (change: (latest: WorkoutDraft) => WorkoutDraft) => Promise<boolean>;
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

export { pluralText, shortDate };

export const newId = (): Uuid => newUuid() as Uuid;

/** An inline problem message (announced; never colour alone, the Reps design-system artifact). */
export function Problem({ text }: { text: string | null }): ReactElement | null {
  return text ? (
    <p className="field__error" role="alert">
      {text}
    </p>
  ) : null;
}

/** The edit and delete controls of a set row: one pattern on the active workout and on a confirmed session. */
export function SetActions(props: {
  /** Accessible names: the action and the set it acts on. */
  editName: string;
  deleteName: string;
  onEdit: () => void;
  onDelete: () => void;
}): ReactElement {
  return (
    <span className="strength__set-actions">
      <button type="button" className="btn btn--text btn--icon" aria-label={props.editName} onClick={props.onEdit}>
        <Icon name="pencil" />
      </button>
      <button
        type="button"
        className="btn btn--danger btn--icon"
        aria-label={props.deleteName}
        onClick={props.onDelete}
      >
        <Icon name="trash" />
      </button>
    </span>
  );
}

/**
 * Sends one strength command with the operation id held for this intent (runWithPending, BR-019, A3-12). The key is
 * the account and the command name.
 */
export function sendOnce<T, E extends { kind: string }>(
  accountId: AccountId,
  command: string,
  payload: unknown,
  send: (opts: { operationId: OperationId; accountId: AccountId }) => Promise<Result<T, E>>,
): Promise<Result<T, E>> {
  return runWithPending(pendingKey(accountId, command), payload, (operationId) =>
    send({ operationId, accountId }),
  ) as Promise<Result<T, E>>;
}
