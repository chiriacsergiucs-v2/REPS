// transfer activity data (C-TR-13 importActivities, Task 274 server; Tasks 276 and 277 adapter; F-126). The import is
// one command through `runCommand` (C-PL-01): the operation id and its payload are recorded on the device before
// sending, so a retry sends the same id and the server imports once (BR-019). Reads are read-only invoker functions:
// row-level security returns the caller's own rows only (ADR-009, ADR-030). No raw file leaves the device: only the
// parsed records are sent (Task 275 Out). Kept apart from `TransferData` so the CSV wizard and its fakes are unchanged;
// the activity screens take it as a prop, passed by the app only while F-126 is enabled.
import { callFunction, readError, runCommand, type CommandError, overwrites } from '@reps/backend';
import { canonicalDecimal } from '@reps/shared/decimal';
import type { OperationId, AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import type {
  ActivityImportError,
  ActivityImportSummary,
  ActivityPreferenceError,
  ActivitySourcePreference,
  FitActivity,
  StoredActivity,
} from '../model/index.ts';
import type { ReadError } from './index.ts';

type Opts = { operationId: OperationId; accountId: AccountId };

export interface ActivityData {
  /** The caller's own imported activities, newest first (read; stores nothing). */
  listActivities(): Promise<Result<StoredActivity[], ReadError>>;
  /** C-TR-13: one server operation; a retry passes the same operation id and the same records. */
  importActivities(
    records: ReadonlyArray<FitActivity>,
    opts: Opts,
  ): Promise<Result<ActivityImportSummary, CommandError<ActivityImportError>>>;
  /** The caller's own source preferences, one per activity kind. */
  listPreferences(): Promise<Result<ActivitySourcePreference[], ReadError>>;
  /** Sets the preferred source of one activity kind; a retry passes the same operation id. */
  setPreference(
    pref: ActivitySourcePreference,
    opts: Opts,
  ): Promise<Result<ActivitySourcePreference, CommandError<ActivityPreferenceError>>>;
}

type RawActivity = {
  id: Uuid;
  source: string;
  sourceRef: string;
  startedAt: string;
  durationSeconds: number | null;
  distanceM: string | null;
  energyKcal: string | null;
};

const toStored = (r: RawActivity): StoredActivity => ({
  id: r.id,
  source: r.source,
  sourceRef: r.sourceRef,
  startedAt: r.startedAt as Instant,
  durationSeconds: r.durationSeconds,
  distanceM: r.distanceM === null ? null : canonicalDecimal(r.distanceM),
  energyKcal: r.energyKcal === null ? null : canonicalDecimal(r.energyKcal),
});

export const activityData: ActivityData = {
  async listActivities() {
    const outcome = await callFunction('transfer_list_imported_activities', {});
    return outcome.kind === 'answer' ? ok((outcome.body as RawActivity[]).map(toStored)) : err(readError(outcome));
  },
  importActivities: (records, opts) =>
    runCommand<ActivityImportSummary, ActivityImportError>(
      'transfer_import_activities',
      {
        p_batch: {
          activities: records.map((r) => ({
            source: r.source,
            sourceRef: r.sourceRef,
            startedAt: r.startedAt,
            durationSeconds: r.durationSeconds,
            distanceM: r.distanceM,
            energyKcal: r.energyKcal,
          })),
        },
      },
      opts,
    ),
  async listPreferences() {
    const outcome = await callFunction('transfer_list_activity_source_preferences', {});
    return outcome.kind === 'answer' ? ok(outcome.body as ActivitySourcePreference[]) : err(readError(outcome));
  },
  setPreference: (pref, opts) =>
    runCommand<ActivitySourcePreference, ActivityPreferenceError>(
      'transfer_set_activity_source_preference',
      { p_activity_kind: pref.activityKind, p_preferred_source: pref.preferredSource },
      { ...opts, overwrites: overwrites('source_preference', pref.activityKind) },
    ),
};
