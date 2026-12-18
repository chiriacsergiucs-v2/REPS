// The Monday of the week that holds a civil date (D-334); shared by the weekly summary and the trainer's weekly tags.
import { addDays, type CivilDate } from '@reps/shared/time';

export function mondayOf(date: CivilDate): CivilDate {
  const [y, m, d] = date.split('-').map(Number) as [number, number, number];
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
  return addDays(date, -((weekday + 6) % 7));
}
