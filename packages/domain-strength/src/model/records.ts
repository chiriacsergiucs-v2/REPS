// C-ST-28 exerciseRecords (F-096; ADR-029, D-495, D-499, D-500, D-503; BR-015, BR-036, BR-042): the heaviest load, the best
// total volume of one session and the best estimated one-rep max of an exercise, with where each was reached, and the
// sets that beat an earlier set. Pure and exact (D-408): loads are compared in kilograms by exact conversion (1 lb =
// 0.45359237 kg), the stored value and unit are returned unchanged and nothing is stored. The caller passes only the
// client's own sessions (BR-025, D-500).
//
// Counted sets: those of confirmed, not deleted sessions that are not excluded from comparison (D-346) and have a load
// above 0 (a body-weight set has no load to rank and, like the estimate, is never shown as zero). A tie keeps the
// earlier set. "Earlier" is session date, then confirmation time, then position in the session.
import { compareDecimals, type Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { estimateForSet } from './estimate.ts';
import { convertLoad, volumeLoad } from './load.ts';
import type { ExerciseRecords, OneRepMaxEstimate, PerformedSet, WorkoutSession } from './types.ts';

const ZERO = '0' as Decimal;
const kg = (value: Decimal, unit: 'kg' | 'lb'): Decimal => convertLoad(value, unit, 'kg');

/** The sessions of the exercise, oldest first, with their counted sets in set order. */
function countedSessions(
  exerciseId: Uuid,
  sessions: ReadonlyArray<WorkoutSession>,
): { session: WorkoutSession; sets: PerformedSet[] }[] {
  return sessions
    .filter((s) => s.deletedAt === null)
    .sort((a, b) => a.sessionDate.localeCompare(b.sessionDate) || a.confirmedAt.localeCompare(b.confirmedAt))
    .map((session) => ({
      session,
      sets: session.sets
        .filter(
          (set) =>
            set.exerciseId === exerciseId && !set.excludedFromComparison && compareDecimals(set.loadValue, ZERO) > 0,
        )
        .sort((a, b) => a.position - b.position),
    }))
    .filter(({ sets }) => sets.length > 0);
}

export function exerciseRecords(input: { exerciseId: Uuid; sessions: ReadonlyArray<WorkoutSession> }): ExerciseRecords {
  const { exerciseId } = input;
  let heaviest: ExerciseRecords['heaviest'] = null;
  let bestVolume: ExerciseRecords['bestVolume'] = null;
  let bestEstimate: ExerciseRecords['bestEstimate'] = null;
  const newRecordSetIds = new Set<Uuid>();
  let heaviestKg: Decimal | null = null;
  let estimateKg: Decimal | null = null;

  for (const { session, sets } of countedSessions(exerciseId, input.sessions)) {
    const source = { sessionId: session.id, sessionDate: session.sessionDate };
    // Every counted set adds to the volume, warm-ups included (D-499), each converted to kilograms first.
    const volume = volumeLoad(
      sets.map((set) => ({ loadValue: kg(set.loadValue, set.loadUnit), reps: set.reps })),
      { includeWarmups: true },
    );
    for (const set of sets) {
      const load = kg(set.loadValue, set.loadUnit);
      let beatsEarlier = false;
      if (heaviestKg === null || compareDecimals(load, heaviestKg) > 0) {
        beatsEarlier = heaviestKg !== null;
        heaviestKg = load;
        heaviest = { ...source, setId: set.id, loadValue: set.loadValue, loadUnit: set.loadUnit };
      }
      const estimate: OneRepMaxEstimate | null = estimateForSet(set);
      if (estimate) {
        const value = kg(estimate.value, estimate.unit);
        if (estimateKg === null || compareDecimals(value, estimateKg) > 0) {
          beatsEarlier ||= estimateKg !== null;
          estimateKg = value;
          bestEstimate = { ...source, setId: set.id, estimate };
        }
      }
      if (beatsEarlier) newRecordSetIds.add(set.id);
    }
    if (bestVolume === null || compareDecimals(volume, bestVolume.volumeKgReps) > 0) {
      bestVolume = { ...source, volumeKgReps: volume };
    }
  }
  return { exerciseId, heaviest, bestVolume, bestEstimate, newRecordSetIds };
}
