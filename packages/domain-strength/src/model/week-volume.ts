// The weekly training volume of SCR-010 (owner rule 2027-01-01): Σ load × reps of the week's working sets (BR-036),
// each load converted to the athlete's unit, whole units.
import { addDecimals, divideRounded, type Decimal } from '@reps/shared/decimal';
import { addDays, type CivilDate } from '@reps/shared/time';
import { convertLoad, volumeLoad } from './load.ts';
import type { LoadUnit, WorkoutSession } from './types.ts';

/** The totals of the Monday-to-Sunday week starting `monday` and of the week before it. */
export function weekVolumes(
  sessions: ReadonlyArray<WorkoutSession>,
  monday: CivilDate,
  unit: LoadUnit,
): { current: Decimal; previous: Decimal } {
  const total = (from: CivilDate, to: CivilDate): Decimal => {
    const sets = sessions
      .filter((s) => s.deletedAt === null && s.sessionDate >= from && s.sessionDate <= to)
      .flatMap((s) => s.sets)
      .map((set) => ({ ...set, loadValue: convertLoad(set.loadValue, set.loadUnit, unit) }));
    return divideRounded(addDecimals(volumeLoad(sets), '0' as Decimal), '1' as Decimal, 0);
  };
  return { current: total(monday, addDays(monday, 6)), previous: total(addDays(monday, -7), addDays(monday, -1)) };
}
