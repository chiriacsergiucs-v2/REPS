// Commands (C-PL-01, C-PL-02; ADR-006, ADR-010, D-317, D-427, D-437). One operation id per intended action; the id,
// the command name and its input are written to the device store before sending and removed on a definitive answer,
// so a reload during an unconfirmed save resends the same id and the server keeps one record (BR-019). `Offline` is
// refused before sending and stores nothing; `Unconfirmed` keeps the pending command for Retry and for the next launch.
import {
  backendConfigured,
  backendSettings,
  callFunction,
  deviceOnline,
  storedSession,
  withTimeout,
  type RpcOutcome,
} from '../backend.ts';
import { logUnexpected } from '@reps/shared/logger';
import { pendingCommands, type DeviceStoreError } from '@reps/device';
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid, OperationConflict, Transport, Unauthenticated } from '@reps/shared/errors';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { keepRefusedSave, withoutRefused } from './refused-saves.ts';

/** The SQL functions in `public` a command may call (contracts.md §3); each package adds its own. */
export type CommandName =
  // guardian deletes, a new friend code and blocking (owner decisions 2026-12-26)
  | 'consent_delete_event'
  | 'consent_delete_circle'
  | 'social_rotate_friend_code'
  | 'social_block_friend'
  | 'social_unblock'
  | 'identity_update_display_name'
  // health consent (WP-065)
  | 'identity_give_health_consent'
  | 'identity_withdraw_health_consent'
  // dashboard layout (F-098, C-ID-14, Task 758)
  | 'identity_set_dashboard_layout'
  // named layouts (F-098, C-ID-24, C-ID-25, Task 913)
  | 'identity_save_named_layout'
  | 'identity_delete_named_layout'
  // recall sheet dismissal (Task 222, C-ID-16)
  | 'identity_dismiss_recall'
  // notification preferences (Task 108, C-ID-20)
  | 'identity_save_notification_preference'
  // onboarding-seen flag (Task 479)
  | 'identity_mark_onboarding_seen'
  // admin app settings (Task 694)
  | 'admin_set_app_setting'
  // food (WP-031..WP-035)
  | 'food_save_entry'
  | 'food_revise_entry'
  | 'food_set_entry_deleted'
  | 'food_replace_energy_only'
  // food day review mark (Task 232, C-FO-66; adapter Task 233; removal C-FO-103, Task 234)
  | 'food_set_day_reviewed'
  | 'food_clear_day_review'
  // food multi-day repeat (Task 79, BR-049)
  | 'food_repeat_entry'
  // food saved meals (Task 147, 148) and routine suggestions (Task 195, 196)
  | 'food_save_saved_meal'
  | 'food_log_saved_meal'
  // food meal slots (ADR-036, Tasks 202, 231)
  | 'food_save_meal_slots'
  | 'discovery_save_story_settings'
  // food favourites and ratings (Tasks 259, 268; C-FO-74, C-FO-76)
  | 'food_set_favourite'
  | 'food_set_rating'
  // food meal targets (Task 208, C-FO-69; adapter Task 209)
  | 'food_set_meal_target'
  // food personal foods (Task 141, C-FO-60)
  | 'food_save_personal_food'
  | 'food_delete_personal_food'
  | 'food_save_serving'
  // food catalog issue report (Task 333, C-FO-48)
  | 'food_report_catalog_issue'
  // food recipes (Task 144, C-FO-65)
  | 'food_save_recipe'
  // food recipe steps (Task 179, C-FO-100)
  | 'food_save_recipe_steps'
  | 'food_copy_library_recipe'
  // food meal plan (Task 171, C-FO-81, C-FO-82; Task 175, C-FO-86, C-FO-87; C-FO-89)
  | 'food_save_plan'
  | 'food_activate_plan'
  | 'food_swap_plan_item'
  | 'food_lock_plan_item'
  | 'food_unlock_plan_item'
  // planned day to the diary (Task 170, C-FO-85; screen Task 323)
  | 'food_add_plan_day_to_diary'
  // day checklist (Task 447, C-FO-112, C-FO-113)
  | 'food_add_plan_day_item'
  | 'food_set_plan_day_item_state'
  | 'food_update_plan_day_item'
  | 'food_delete_plan_day_item'
  // food grocery list (Task 166, C-FO-90 to C-FO-92)
  | 'food_save_grocery_list'
  | 'food_check_grocery_item'
  | 'food_build_grocery_list'
  // ADR-049 (C-FO-96, C-FO-97)
  | 'food_delete_meal_plans'
  | 'food_delete_grocery_list'
  | 'food_confirm_suggestion'
  | 'food_skip_suggestion'
  // food routine item editor (Task 197, C-FO-52) and settings (Task 303, C-FO-40; adapter Task 305)
  | 'food_save_routine_item'
  | 'food_set_settings'
  // food weekly budget (Task 211, C-FO-53; adapter Task 212)
  | 'food_set_weekly_budget'
  // food water and fasting (WP-093, WP-094)
  | 'food_save_water'
  | 'food_set_water_deleted'
  | 'food_start_fast'
  | 'food_end_fast'
  | 'food_revise_fast'
  // body measurements (Task 356, C-BO-01, C-BO-02)
  | 'body_save_measurement'
  | 'body_set_measurement_deleted'
  | 'body_delete_all_measurements'
  | 'body_delete_all_calorie_targets'
  | 'food_apply_plan_template'
  | 'body_save_profile'
  | 'strength_save_routine'
  | 'strength_delete_routine'
  | 'strength_delete_all_routines'
  // changes of a finished workout kept in its routine (F-058, Task 339)
  | 'strength_update_routine_from_session'
  | 'body_delete_all_profile'
  // food goals and targets (WP-096, WP-098)
  | 'food_save_goal'
  | 'food_set_trainer_goal'
  | 'food_save_target'
  // consent (WP-050, WP-058, WP-051, WP-052)
  | 'consent_create_invitation'
  | 'consent_reissue_invitation'
  | 'consent_cancel_invitation'
  | 'consent_accept_invitation'
  | 'consent_change_grant'
  // care circle (Task 389)
  | 'consent_create_circle'
  | 'consent_invite_member'
  | 'consent_accept_circle_invitation'
  | 'feeding_log_event'
  | 'consent_remove_circle_member'
  | 'consent_cancel_circle_invitation'
  | 'consent_leave_circle'
  // strength (WP-040..WP-048)
  | 'strength_create_exercise'
  | 'strength_rename_exercise'
  | 'strength_finish_session'
  | 'strength_revise_session'
  | 'strength_set_session_deleted'
  | 'strength_set_rest_timer'
  | 'strength_save_equipment'
  | 'strength_save_reminder'
  | 'strength_set_reminder_deleted'
  // strength reassign sets (Task 244, C-ST-34)
  | 'strength_reassign_sets'
  // strength equipment tags (Task 768, C-ST-46, C-ST-47)
  | 'strength_create_location'
  | 'strength_set_location_equipment'
  | 'strength_rename_location'
  | 'strength_delete_location'
  | 'strength_set_exercise_equipment'
  // strength activity entries (Task 84, ADR-030)
  | 'strength_log_activity'
  | 'strength_revise_activity'
  | 'strength_set_activity_deleted'
  // strength schedule (Task 157, C-ST-43, C-ST-44)
  | 'strength_save_schedule_day'
  | 'strength_set_schedule_override'
  // schedule override removal (Task 158)
  | 'strength_remove_schedule_override'
  // transfer (WP-064)
  | 'transfer_import_batch'
  // transfer activity import and source preference (Tasks 274, 277; F-126, C-TR-13)
  | 'transfer_import_activities'
  | 'transfer_set_activity_source_preference'
  // transfer undo (Task 198, C-TR-12)
  | 'transfer_undo_import'
  // coaching (WP-055, WP-056, WP-057)
  | 'coaching_publish_note'
  | 'coaching_edit_note'
  | 'coaching_save_prep_note'
  | 'coaching_set_prep_note_hidden'
  | 'coaching_add_comment'
  | 'coaching_edit_comment'
  | 'coaching_set_comment_deleted'
  // coaching week tags (Task 341, C-CH-16 and C-CH-17)
  | 'coaching_save_plan'
  | 'coaching_delete_plan'
  | 'coaching_assign_plan'
  | 'coaching_unassign_plan'
  // date move by the client (F-074, Task 1044)
  | 'coaching_move_assignment'
  // starter routine links (F-066, Task 1041)
  | 'coaching_create_starter_link'
  | 'coaching_delete_starter_link'
  | 'coaching_save_starter_routine'
  | 'food_save_trainer_template'
  | 'food_delete_trainer_template'
  | 'food_send_trainer_template'
  | 'food_unsend_trainer_template'
  | 'food_copy_trainer_template'
  | 'coaching_set_week_tag'
  | 'coaching_clear_week_tag'
  // questionnaire (Task 460, F-073)
  | 'coaching_define_questionnaire'
  | 'coaching_answer_questionnaire'
  | 'coaching_skip_questionnaire'
  // social friends and groups (Tasks 404, 405)
  | 'social_get_friend_code'
  | 'social_request_friend'
  | 'social_accept_friend'
  | 'social_remove_friend'
  | 'social_set_friend_visibility'
  | 'social_create_group'
  | 'social_invite_to_group'
  | 'social_join_group'
  | 'social_leave_group'
  | 'social_remove_group_member'
  // menstrual cycle tracking (Task 363, ADR-058)
  | 'health_give_cycle_consent'
  | 'health_withdraw_cycle_consent'
  | 'health_save_cycle_entry'
  | 'health_set_cycle_entry_deleted'
  | 'health_delete_cycle_data'
  | 'health_set_cycle_sharing'
  // discovery trainer profile (Task 498, C-DI-02)
  | 'discovery_publish_profile'
  | 'discovery_set_search_terms'
  // discovery inquiries (Task 504, F-078)
  | 'discovery_send_inquiry'
  | 'discovery_decline_inquiry'
  | 'discovery_block_inquirer'
  | 'discovery_accept_inquiry'
  | 'discovery_accept_invitation'
  // community recipe posts (Tasks 463, 464)
  | 'discovery_publish_post'
  | 'discovery_hide_post'
  | 'discovery_delete_post'
  | 'discovery_comment_post'
  | 'discovery_save_post'
  | 'discovery_follow_author'
  | 'discovery_report_post'
  | 'discovery_create_share_link'
  | 'discovery_continue_from_share';

/** The transport the command layer uses; production is the backend door, tests pass a fake (M-net). */
export type Send = (name: string, args: Record<string, unknown>, signal?: AbortSignal) => Promise<RpcOutcome>;

export type { CommandError } from './operation-id.ts';
import type { CommandError } from './operation-id.ts';

export interface RunOptions {
  operationId: OperationId;
  /** The signed-in account that owns the pending record (C-PL-04 is account-scoped). */
  accountId: AccountId;
  /** Defaults to the backend door. */
  send?: Send;
  /** The clock for `createdAt` (ADR-013). */
  now?: () => Instant;
  /** What the command overwrites (`overwrites(...)`); an older pending command of the same target is dropped. */
  overwrites?: string;
}

/**
 * P1-11: a command that overwrites one thing names it, so that an older pending one is not resent at the next launch
 * over the newer save. A create names nothing: two creates are two records, and both are resent. Each adapter names its
 * own target, so a disabled feature leaves no trace in the build (T-201).
 */
export const overwrites = (...target: unknown[]): string => JSON.stringify(target);

export { newOperationId, newUuid, setUuidSource } from './operation-id.ts';

/** Diagnostics without payload (QG-05): the command name and the SQLSTATE only. */
export type CommandLog = (entry: { command: string; sqlstate: string }) => void;
let log: CommandLog = ({ command, sqlstate }) => logUnexpected({ source: command, code: `SQLSTATE ${sqlstate}` });
/** Tests replace the log sink to check that no payload is written. */
export function setCommandLog(next: CommandLog): CommandLog {
  const previous = log;
  log = next;
  return previous;
}

const INVALID_STATES = new Set(['22P02', '22007', '22008', '23502', '23514']);

/**
 * D-437 (revision 2026-12-23): SQLSTATE classes that report the server's state, not the command: connection (08),
 * transaction rollback (40), resources (53), operator intervention (57, a statement timeout included) and system error
 * (58). The same command may succeed later, so the answer is not definitive.
 */
const isTransientSqlState = (sqlstate: string): boolean => /^(08|40|53|57|58)/.test(sqlstate);

/** D-437: any other raised SQLSTATE becomes a value; nothing was stored (the transaction rolled back). */
export function mapSqlState(command: string, sqlstate: string): Invalid | OperationConflict {
  if (sqlstate === '23505') return { kind: 'operation_conflict' };
  if (!INVALID_STATES.has(sqlstate)) log({ command, sqlstate });
  return { kind: 'invalid', field: 'unknown', code: sqlstate };
}

type Body<T, E> = { ok: true; value: T } | { ok: false; error: E };

function isBody<T, E>(body: unknown): body is Body<T, E> {
  if (typeof body !== 'object' || body === null || !('ok' in body)) return false;
  const value = body as { ok: unknown; value?: unknown; error?: unknown };
  return value.ok === true ? 'value' in value : value.ok === false && typeof value.error === 'object';
}

/**
 * C-PL-01: sends `name(p_operation_id, ...input)` and returns the server's typed result. Server errors pass through
 * unchanged; the client adds only `Offline`, `Unconfirmed`, `unauthenticated` and the device-store error.
 */
export async function runCommand<T, E>(
  name: CommandName,
  input: Record<string, unknown>,
  opts: RunOptions,
): Promise<Result<T, CommandError<E>>> {
  const send = opts.send ?? callFunction;
  if (!deviceOnline()) return err({ kind: 'offline' });
  const now = opts.now ?? (() => new Date().toISOString() as Instant);
  // A record already there under this id belongs to an earlier send that may have reached the server.
  const before = await pendingCommands.list(opts.accountId);
  const sentBefore = !before.ok || before.value.some((c) => c.operationId === opts.operationId);
  const stored = await pendingCommands.put({
    accountId: opts.accountId,
    operationId: opts.operationId,
    name,
    input,
    createdAt: now(),
    ...(opts.overwrites === undefined ? {} : { overwrites: opts.overwrites }),
  });
  if (!stored.ok) return err(stored.error);
  const superseded =
    opts.overwrites === undefined ? [] : await supersede(opts.accountId, opts.operationId, opts.overwrites);
  const result = await deliver<T, E>(name, input, opts.operationId, send);
  // Offline on a first send: nothing left the device, so nothing is kept to resend and the older records come back.
  if (!result.ok && (result.error as { kind?: unknown }).kind === 'offline' && !sentBefore) {
    await pendingCommands.remove(opts.operationId);
    for (const older of superseded) await pendingCommands.put(older);
  }
  return result;
}

/** Drops the account's older pending commands of the same target (P1-11) and returns them. */
async function supersede(accountId: AccountId, operationId: OperationId, target: string) {
  const listed = await pendingCommands.list(accountId);
  if (!listed.ok) return []; // the newer command still goes out; the older record stays
  const dropped = listed.value.filter((c) => c.operationId !== operationId && c.overwrites === target);
  for (const older of dropped) await pendingCommands.remove(older.operationId);
  return dropped;
}

async function deliver<T, E>(
  name: string,
  input: Record<string, unknown>,
  operationId: OperationId,
  send: Send,
): Promise<Result<T, CommandError<E>>> {
  // D-451: no answer within 30 seconds aborts the request; the result is `Unconfirmed` and the pending record stays,
  // so Retry and the next launch resend the same operation id (BR-019).
  const timed = await withTimeout((signal) => send(name, { ...input, p_operation_id: operationId }, signal));
  const outcome: RpcOutcome = timed.timedOut ? { kind: 'unconfirmed' } : timed.value;
  switch (outcome.kind) {
    case 'offline':
    case 'unconfirmed':
    case 'unauthenticated':
      // Not definitive: the pending record stays and is resent with the same id (Retry, next launch, re-sign-in).
      // Exception: `runCommand` drops the record of a first send answered `offline` (nothing was sent).
      return err(outcome);
    case 'sql_error':
      if (isTransientSqlState(outcome.sqlstate)) return err({ kind: 'unconfirmed' }); // the pending record stays
      await pendingCommands.remove(operationId);
      return err(mapSqlState(name, outcome.sqlstate));
    case 'answer': {
      await pendingCommands.remove(operationId);
      if (!isBody<T, E>(outcome.body)) {
        log({ command: name, sqlstate: 'shape' });
        return err({ kind: 'invalid', field: 'unknown', code: 'shape' } as Invalid);
      }
      return outcome.body.ok ? ok(outcome.body.value) : err(outcome.body.error);
    }
  }
}

/**
 * Sends one command under a given id and keeps no device record: the retry of one command (the same id and input,
 * BR-019), and the first send of a command that must never be resent on its own (a secret, or one that widens consent).
 */
export async function retryCommand<T, E>(
  name: CommandName,
  input: Record<string, unknown>,
  operationId: OperationId,
  send: Send = callFunction,
): Promise<Result<T, CommandError<E>>> {
  if (!deviceOnline()) return err({ kind: 'offline' });
  return deliver<T, E>(name, input, operationId, send);
}

/** `answered`: a definitive answer arrived (confirmed, invalid, denied, conflict) and the record was removed. */
export type ResendReport = {
  resent: number;
  answered: number;
  stillPending: number;
  /** The definitive answers (G-075: a resent import's result is shown on SCR-054), in the order they were resent. */
  answers: ResendAnswer[];
};
export type ResendAnswer = { name: string; operationId: OperationId; result: Result<unknown, { kind: string }> };

/** Never resent: an older build stored these, and a late one would delete rows added since (QG-15). */
const NEVER_RESENT: ReadonlySet<string> = new Set([
  'food_delete_meal_plans',
  'food_delete_grocery_list',
  'body_delete_all_measurements',
  'body_delete_all_calorie_targets',
  'body_delete_all_profile',
  'strength_delete_all_routines',
]);

/** True while the device's session is still the account's: the server takes the owner from the session. */
const sessionIs = (accountId: AccountId): boolean => !backendConfigured() || storedSession()?.accountId === accountId;

/**
 * D-427: at launch, resends each pending command of the account with its stored id, while it stays signed in. A refused
 * one is kept for the app's notice (`refused-saves.ts`) and is not sent again.
 */
export async function resendPendingCommands(
  accountId: AccountId,
  send: Send = callFunction,
): Promise<Result<ResendReport, DeviceStoreError>> {
  const listed = await pendingCommands.list(accountId);
  if (!listed.ok) return listed;
  for (const old of listed.value) if (NEVER_RESENT.has(old.name)) await pendingCommands.remove(old.operationId);
  const waiting = withoutRefused(
    accountId,
    listed.value.filter((c) => !NEVER_RESENT.has(c.name)),
  );
  const report: ResendReport = { resent: 0, answered: 0, stillPending: 0, answers: [] };
  for (const command of waiting) {
    // A newer save made while this resend runs removes the record it supersedes (P1-11): it is not sent.
    const current = await pendingCommands.list(accountId);
    if (current.ok && !current.value.some((c) => c.operationId === command.operationId && !c.refused)) continue;
    // Signed out or another account signed in during the resend: the rest waits for this account (P2-02).
    if (!sessionIs(accountId)) {
      report.stillPending = waiting.length - report.answered;
      break;
    }
    report.resent += 1;
    const result = await deliver<unknown, { kind: string }>(
      command.name,
      command.input as Record<string, unknown>,
      command.operationId,
      send,
    );
    const definitive = result.ok || !['offline', 'unconfirmed', 'unauthenticated'].includes(result.error.kind);
    if (definitive) {
      report.answered += 1;
      report.answers.push({ name: command.name, operationId: command.operationId, result });
      if (!result.ok) await keepRefusedSave(command, result.error.kind);
    } else report.stillPending += 1;
  }
  return ok(report);
}

/**
 * C-PL-05 (D-450): after sign-in, asks the server for the oldest supported client build. `supported` is false when this
 * build is older, and the app then shows "Update required" and sends no command. Signed-in only: `anon` cannot call
 * the function (data-model.md §4.8). A refused or malformed answer is not read as "unsupported": the check could not be
 * made, so the caller carries on and checks again at the next launch or sign-in.
 */
export async function checkClientVersion(
  opts: { send?: Send; build?: number } = {},
): Promise<Result<{ supported: boolean }, Transport | Unauthenticated | Invalid>> {
  const send = opts.send ?? callFunction;
  const build = opts.build ?? backendSettings().clientBuild;
  const outcome = await send('platform_min_client_version', {});
  switch (outcome.kind) {
    case 'offline':
    case 'unconfirmed':
    case 'unauthenticated':
      return err(outcome);
    case 'sql_error':
      log({ command: 'platform_min_client_version', sqlstate: outcome.sqlstate });
      return err({ kind: 'invalid', field: 'unknown', code: outcome.sqlstate });
    case 'answer': {
      const minimum = outcome.body;
      if (typeof minimum !== 'number' || !Number.isInteger(minimum)) {
        log({ command: 'platform_min_client_version', sqlstate: 'shape' });
        return err({ kind: 'invalid', field: 'unknown', code: 'shape' });
      }
      return ok({ supported: build >= minimum });
    }
  }
}

export { dismissRefusedSaves, hasRefusedSaves, subscribeRefusedSaves } from './refused-saves.ts';

// Per-tab pending-command store (G-027): the same operation id on a retry of an unconfirmed command.
export {
  clearPendingStore,
  fingerprintOf,
  hasPending,
  operationIdFor,
  pendingKey,
  runWithPending,
} from './pending-store.ts';
