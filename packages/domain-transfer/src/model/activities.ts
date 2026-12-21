// Pure rules of the activity import and the source preference (Tasks 276, 277; F-126). Cardio stays outside the strength
// denominator: nothing here reads a strength type.
import type { FitActivity, StoredActivity } from './types.ts';

/**
 * The one activity kind the preference is kept for. The repo names no activity-kind list and the stored rows carry no
 * sport, so a preference applies to all imported activities until the owner answers the kind question (owner item).
 */
export const ACTIVITY_KIND_ALL = 'all';

export type ActivityPreviewRow = { activity: FitActivity; duplicate: boolean };

/**
 * The preview of a file: a record is a duplicate when the person already holds its source reference, or an earlier
 * record of the same file has it (the database skips such a record and counts it, C-TR-13).
 */
export function previewActivities(
  records: ReadonlyArray<FitActivity>,
  held: ReadonlyArray<Pick<StoredActivity, 'sourceRef'>>,
): ActivityPreviewRow[] {
  const seen = new Set(held.map((h) => h.sourceRef));
  return records.map((activity) => {
    const duplicate = seen.has(activity.sourceRef);
    seen.add(activity.sourceRef);
    return { activity, duplicate };
  });
}

/** The records a confirmed preview sends: the duplicates stay out, so a repeated import adds nothing. */
export const newActivities = (rows: ReadonlyArray<ActivityPreviewRow>): FitActivity[] =>
  rows.filter((r) => !r.duplicate).map((r) => r.activity);

/** The source names in the list, each once, in first-seen order. */
export const activitySources = (list: ReadonlyArray<Pick<StoredActivity, 'source'>>): string[] => [
  ...new Set(list.map((a) => a.source)),
];

/**
 * The imported list in display order: activities of the preferred source first, then the others, each group newest
 * first. No preference keeps the plain newest-first order. Nothing is merged or dropped (Task 277 Out).
 */
export function orderActivities(list: ReadonlyArray<StoredActivity>, preferredSource: string | null): StoredActivity[] {
  const rank = (a: StoredActivity): number => (preferredSource !== null && a.source === preferredSource ? 0 : 1);
  return [...list].sort(
    (a, b) => rank(a) - rank(b) || (a.startedAt < b.startedAt ? 1 : a.startedAt > b.startedAt ? -1 : 0),
  );
}
