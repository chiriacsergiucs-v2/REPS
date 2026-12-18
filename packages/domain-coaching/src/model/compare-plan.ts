// Task 336 (was PT-633; PF-111 plan versus performed session): a pure comparison of a plan version with a performed
// session. Each planned exercise is matched to the session by exercise link and marked `done`, `skipped` or `replaced`;
// an exercise performed but not planned is `added`. It reads no database and decides nothing about adherence: it only
// marks (Task 336 Out). Strength is reached only through its index (EN-3, AC 4).
// The plan entities are not built yet (PF-079); `PlanVersion` is the smallest input this function needs. A planned
// exercise names the exercises that may stand in for it (`substituteIds`) and, optionally, the load it asks for.
// Loads are canonical decimal strings (D-408) and are compared as text with their unit, never as floating point (AC 3).
import type { LoadUnit, WorkoutSession } from '@reps/domain-strength';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';

export type PlannedExercise = {
  exerciseId: Uuid;
  /** Exercises the plan accepts instead of this one; the first one performed marks this exercise `replaced`. */
  substituteIds?: ReadonlyArray<Uuid>;
  /** The load the plan asks for, when it fixes one. */
  load?: { value: Decimal; unit: LoadUnit };
};
export type PlanVersion = { exercises: ReadonlyArray<PlannedExercise> };

export type PlanExerciseMark =
  | { exerciseId: Uuid; mark: 'done'; setCount: number; loadAsPlanned: boolean | null }
  | { exerciseId: Uuid; mark: 'skipped' }
  | { exerciseId: Uuid; mark: 'replaced'; replacedBy: Uuid; setCount: number }
  | { exerciseId: Uuid; mark: 'added'; setCount: number };

/** The planned exercises in plan order, then the added ones in the order the session first performed them. */
export function comparePlan(plan: PlanVersion, session: WorkoutSession): PlanExerciseMark[] {
  const performed = new Map<Uuid, WorkoutSession['sets']>();
  for (const set of [...session.sets].sort((a, b) => a.position - b.position)) {
    const sets = performed.get(set.exerciseId);
    if (sets) sets.push(set);
    else performed.set(set.exerciseId, [set]);
  }
  const planned = new Set(plan.exercises.map((e) => e.exerciseId));
  const consumed = new Set<Uuid>();
  const marks: PlanExerciseMark[] = [];

  for (const exercise of plan.exercises) {
    const sets = performed.get(exercise.exerciseId);
    if (sets) {
      consumed.add(exercise.exerciseId);
      const load = exercise.load;
      marks.push({
        exerciseId: exercise.exerciseId,
        mark: 'done',
        setCount: sets.length,
        loadAsPlanned: load ? sets.every((s) => s.loadValue === load.value && s.loadUnit === load.unit) : null,
      });
      continue;
    }
    const substitute = (exercise.substituteIds ?? []).find(
      (id) => performed.has(id) && !planned.has(id) && !consumed.has(id),
    );
    if (substitute) {
      consumed.add(substitute);
      marks.push({
        exerciseId: exercise.exerciseId,
        mark: 'replaced',
        replacedBy: substitute,
        setCount: performed.get(substitute)?.length ?? 0,
      });
    } else {
      marks.push({ exerciseId: exercise.exerciseId, mark: 'skipped' });
    }
  }
  for (const [exerciseId, sets] of performed) {
    if (!consumed.has(exerciseId)) marks.push({ exerciseId, mark: 'added', setCount: sets.length });
  }
  return marks;
}
