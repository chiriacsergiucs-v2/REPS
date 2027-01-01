// The trainer-authored plan and its assignment (Task 1020, F-011): pure types and the draft check. The database checks
// the same bounds (coaching_save_plan). A rescheduled workout counts in the week it was originally assigned (owner
// answer to Question 867), so `countedWeek` comes from the server and never follows `dueDate`.
import { parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, Instant } from '@reps/shared/time';

export const PLAN_NAME_MAX = 200;
export const PLAN_EXERCISES_MAX = 50;
export const PLAN_SETS_MAX = 100;
export const PLAN_REPS_MAX = 1000;
export const PLAN_NOTE_MAX = 2000;

export type PlanExercise = { name: string; sets: number; reps: number; loadKg?: Decimal };
export type PlanContent = { exercises: PlanExercise[]; note?: string };

export type CoachingPlan = {
  id: Uuid;
  name: string;
  revision: number;
  /** The latest version; an assignment keeps the version it was made with. */
  version: number;
  content: PlanContent;
  /** When it was last saved, created or edited; absent from a command's answer. */
  updatedAt?: Instant;
};

export type PlanAssignment = {
  id: Uuid;
  planId: Uuid;
  version: number;
  relationshipId: Uuid;
  clientId: AccountId;
  originalDueDate: CivilDate;
  dueDate: CivilDate;
  /** The Monday of the originally assigned week (D-334). */
  countedWeek: CivilDate;
  assignedAt: Instant;
};

/** One assigned workout as the client reads it: the assignment with the name and content of its own version. */
export type AssignedWorkout = PlanAssignment & { name: string; content: PlanContent };

export type PlanExerciseDraft = { name: string; sets: string; reps: string; loadKg: string };
export type PlanDraft = { name: string; note: string; exercises: PlanExerciseDraft[] };
export const EMPTY_PLAN_EXERCISE: PlanExerciseDraft = { name: '', sets: '', reps: '', loadKg: '' };

export type PlanField = 'name' | 'note' | 'exercises' | 'sets' | 'reps' | 'loadKg';
export type PlanProblem = { field: PlanField; index?: number };

const whole = (raw: string, max: number): number | null => {
  const text = raw.trim();
  if (!/^\d+$/.test(text)) return null;
  const n = Number(text);
  return n >= 1 && n <= max ? n : null;
};
const length = (text: string): number => [...text].length;

/** Every problem at once, so each field can show its own error; nothing is clamped (QG-15). */
export function checkPlanDraft(draft: PlanDraft): Result<{ name: string; content: PlanContent }, PlanProblem[]> {
  const problems: PlanProblem[] = [];
  const name = draft.name.trim();
  if (name === '' || length(name) > PLAN_NAME_MAX) problems.push({ field: 'name' });
  const note = draft.note.trim();
  if (length(note) > PLAN_NOTE_MAX) problems.push({ field: 'note' });
  if (draft.exercises.length === 0 || draft.exercises.length > PLAN_EXERCISES_MAX) {
    problems.push({ field: 'exercises' });
  }
  const exercises = draft.exercises.map((row, index): PlanExercise => {
    const exercise = row.name.trim();
    if (exercise === '' || length(exercise) > PLAN_NAME_MAX) problems.push({ field: 'exercises', index });
    const sets = whole(row.sets, PLAN_SETS_MAX);
    if (sets === null) problems.push({ field: 'sets', index });
    const reps = whole(row.reps, PLAN_REPS_MAX);
    if (reps === null) problems.push({ field: 'reps', index });
    const out: PlanExercise = { name: exercise, sets: sets ?? 0, reps: reps ?? 0 };
    if (row.loadKg.trim() !== '') {
      const load = parseDecimalRo(row.loadKg);
      if (load.ok && /^\d{1,6}(\.\d{1,3})?$/.test(load.value)) out.loadKg = load.value;
      else problems.push({ field: 'loadKg', index });
    }
    return out;
  });
  if (problems.length > 0) return err(problems);
  return ok({ name, content: note === '' ? { exercises } : { exercises, note } });
}

export function planDraft(plan: CoachingPlan): PlanDraft {
  return {
    name: plan.name,
    note: plan.content.note ?? '',
    exercises: plan.content.exercises.map((e) => ({
      name: e.name,
      sets: String(e.sets),
      reps: String(e.reps),
      loadKg: e.loadKg?.replace('.', ',') ?? '',
    })),
  };
}
