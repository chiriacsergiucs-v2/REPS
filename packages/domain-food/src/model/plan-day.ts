// The day checklist (Task 447, PT-836; Question 123): planned meals and workouts of one date, each planned, done or
// skipped. Pure: an item is never removed by a state change, so a skipped meal stays on the list.
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';

export const PLAN_DAY_KINDS = Object.freeze(['meal', 'workout'] as const);
export type PlanDayKind = (typeof PLAN_DAY_KINDS)[number];
export type PlanDayItemState = 'planned' | 'done' | 'skipped';

export type PlanDayItem = {
  id: Uuid;
  date: CivilDate;
  position: number;
  kind: PlanDayKind;
  label: string;
  state: PlanDayItemState;
  planId: Uuid | null;
  mealSlotId: Uuid | null;
  revision: number;
};

export type PlanDayField = 'date' | 'kind' | 'label' | 'itemId' | 'baseRevision' | 'state' | 'operationId';
export type PlanDayError = Invalid<PlanDayField> | NotFound | StaleRevision<PlanDayItem> | CommonCommandError;

/** The database's limit on a label. */
export const PLAN_DAY_LABEL_MAX = 2000;

export type PlanDayNewItem = { date: CivilDate; kind: PlanDayKind; label: string };
export type PlanDayStateChange = { itemId: Uuid; baseRevision: number; state: PlanDayItemState };
export type PlanDayItemRef = { itemId: Uuid; baseRevision: number };
export type PlanDayLabelChange = PlanDayItemRef & { label: string };

/** The items in their saved order. */
export const orderPlanDayItems = (items: ReadonlyArray<PlanDayItem>): PlanDayItem[] =>
  [...items].sort((a, b) => a.position - b.position);

export function validatePlanDayLabel(raw: string): Result<string, Invalid<'label'>> {
  const label = raw.trim();
  if (label === '') return err({ kind: 'invalid', field: 'label', code: 'required' });
  return [...label].length > PLAN_DAY_LABEL_MAX
    ? err({ kind: 'invalid', field: 'label', code: 'too_long' })
    : ok(label);
}

/** A press on "done" or "skipped": the state the item already has is undone back to `planned`. */
export function togglePlanDayItem(item: PlanDayItem, pressed: 'done' | 'skipped'): PlanDayStateChange {
  return { itemId: item.id, baseRevision: item.revision, state: item.state === pressed ? 'planned' : pressed };
}
