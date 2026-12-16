// SCR-023 month grid (BR-042, D-334): weeks start on Monday (ISO 8601); cells outside the month are blank. Pure.
import type { CivilDate, CivilMonth } from '../../../shared/time.ts';

/** Weeks of the month, Monday first; null for a cell outside the month. */
export function monthGrid(month: CivilMonth): (CivilDate | null)[][] {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // Monday = 0
  const cells: (CivilDate | null)[] = Array.from({ length: firstWeekday }, () => null);
  for (let d = 1; d <= days; d += 1) cells.push(`${month}-${String(d).padStart(2, '0')}` as CivilDate);
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (CivilDate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** The month of a civil date. */
export function monthOf(date: CivilDate): CivilMonth {
  return date.slice(0, 7) as CivilMonth;
}

/** The last day of the month. */
export function lastDayOf(month: CivilMonth): CivilDate {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return `${month}-${String(new Date(Date.UTC(y, m, 0)).getUTCDate()).padStart(2, '0')}` as CivilDate;
}
