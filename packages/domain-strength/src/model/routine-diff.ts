// What a finished workout did differently from the routine it followed, and the routine with the chosen changes (F-058,
// Task 340). Pure: the command that saves the lines validates them again.
import type { Uuid } from '@reps/shared/ids';
import type { Routine, RoutineLineInput } from './routine.ts';
import type { DraftSet } from './types.ts';

export type RoutineChange =
  | { kind: 'sets'; exerciseId: Uuid; exerciseName: string; from: number; to: number }
  | { kind: 'remove'; exerciseId: Uuid; exerciseName: string }
  /** The exercises that the routine and the workout share, in the order they were done. */
  | { kind: 'order'; exerciseIds: Uuid[]; exerciseNames: string[] }
  | { kind: 'add'; exerciseName: string; line: RoutineLineInput };

type DoneSet = Pick<DraftSet, 'exerciseId' | 'exerciseName' | 'reps' | 'isWarmup'>;

// The limits of a routine: a change that would break one is not offered.
const MAX_SETS = 100;
const MAX_REPS = 1000;
const MAX_LINES = 100;

/** In the order: sets, left out, order, added. Warm-up sets never count, but keep an exercise from being left out. */
export function routineChanges(routine: Routine, sets: ReadonlyArray<DoneSet>): RoutineChange[] {
  const performed = new Set(sets.map((s) => s.exerciseId));
  // Insertion order is the order of each exercise's first working set.
  const working = new Map<Uuid, { name: string; reps: number[] }>();
  for (const s of sets) {
    if (s.isWarmup) continue;
    const done = working.get(s.exerciseId) ?? { name: s.exerciseName, reps: [] };
    done.reps.push(s.reps);
    working.set(s.exerciseId, done);
  }
  const planned = new Map<Uuid, Routine['lines']>();
  for (const line of routine.lines) planned.set(line.exerciseId, [...(planned.get(line.exerciseId) ?? []), line]);

  const changes: RoutineChange[] = [];
  for (const [exerciseId, [line, second]] of planned) {
    const count = working.get(exerciseId)?.reps.length;
    // On two lines there is no saying which one had more or fewer sets.
    if (!line || second || count === undefined || count === line.targetSets || count > MAX_SETS) continue;
    changes.push({ kind: 'sets', exerciseId, exerciseName: line.exerciseName, from: line.targetSets, to: count });
  }
  for (const [exerciseId, [line]] of planned) {
    if (line && !performed.has(exerciseId)) {
      changes.push({ kind: 'remove', exerciseId, exerciseName: line.exerciseName });
    }
  }
  const before = [...planned.keys()].filter((id) => working.has(id));
  const after = [...working].filter(([id]) => planned.has(id));
  if (after.some(([id], index) => id !== before[index])) {
    changes.push({
      kind: 'order',
      exerciseIds: after.map(([id]) => id),
      exerciseNames: after.map(([, done]) => done.name),
    });
  }
  let room = MAX_LINES - routine.lines.length;
  for (const [exerciseId, { name, reps }] of working) {
    if (planned.has(exerciseId) || room <= 0 || reps.length > MAX_SETS || Math.max(...reps) > MAX_REPS) continue;
    room -= 1;
    changes.push({
      kind: 'add',
      exerciseName: name,
      line: {
        exerciseId,
        targetSets: reps.length,
        repsLow: Math.min(...reps),
        repsHigh: Math.max(...reps),
        restSeconds: null,
      },
    });
  }
  return changes;
}

/** The lines of the routine with the chosen changes: sets, then left out, then order, then added. */
export function applyRoutineChanges(routine: Routine, chosen: ReadonlyArray<RoutineChange>): RoutineLineInput[] {
  let lines: RoutineLineInput[] = routine.lines.map(
    ({ exerciseId, targetSets, repsLow, repsHigh, restSeconds, hold }) => ({
      exerciseId,
      targetSets,
      repsLow,
      repsHigh,
      restSeconds,
      ...(hold ? { hold } : {}),
    }),
  );
  for (const change of chosen) {
    if (change.kind !== 'sets') continue;
    lines = lines.map((l) => (l.exerciseId === change.exerciseId ? { ...l, targetSets: change.to } : l));
  }
  const removed = new Set(chosen.flatMap((c) => (c.kind === 'remove' ? [c.exerciseId] : [])));
  lines = lines.filter((l) => !removed.has(l.exerciseId));
  const order = chosen.find((c) => c.kind === 'order');
  if (order) {
    const rank = new Map(order.exerciseIds.map((id, index) => [id, index]));
    const moved = lines
      .filter((l) => rank.has(l.exerciseId))
      .sort((a, b) => (rank.get(a.exerciseId) ?? 0) - (rank.get(b.exerciseId) ?? 0));
    // The moved lines fill the places they had; the others stay where they are.
    let next = 0;
    lines = lines.map((l) => (rank.has(l.exerciseId) ? (moved[next++] ?? l) : l));
  }
  return [...lines, ...chosen.flatMap((c) => (c.kind === 'add' ? [c.line] : []))];
}
