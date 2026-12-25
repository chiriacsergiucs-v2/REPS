// Romanian text of the schedule override removal (Task 158, SCR-081) and of the finish confirmation state (Task 247,
// SCR-020, SCR-021). All wording is PROPOSED, for the copy review. Kept out of the merged `ro` table and loaded with the
// strength route chunk. Two tables, so the finish texts leave a build without F-059 with their code (T-201).
import { fill, type Params } from './index.ts';

export const roScheduleRemove = {
  'schedule.override.remove': 'Elimină: {action}, {day}',
  'schedule.override.removeConfirm': 'Elimini schimbarea „{action}” din {day}?',
  'schedule.override.removeYes': 'Elimină',
  'schedule.override.removed': 'Schimbarea a fost eliminată.',
  'schedule.error.gone': 'Schimbarea nu mai există. Am încărcat varianta actuală a programului.',
} as const satisfies Record<string, string>;

export const roFinishStatus = {
  'strength.finish.pending.waiting': 'Antrenamentul nu este încă confirmat de server.',
  'strength.finish.pending.confirmed': 'Antrenament confirmat de server.',
} as const satisfies Record<string, string>;

/** The text of an override removal key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tScheduleRemove<K extends keyof typeof roScheduleRemove>(
  key: K,
  ...args: Params<typeof roScheduleRemove, K>
): string {
  return fill(roScheduleRemove[key], args[0]);
}

/** The text of a finish state key. */
export function tFinishStatus(key: keyof typeof roFinishStatus): string {
  return roFinishStatus[key];
}
