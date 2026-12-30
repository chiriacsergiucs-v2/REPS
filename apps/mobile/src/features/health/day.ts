// One logged day as a line of text, for the athlete's history and the trainer's read (the native counterpart of
// apps/web/src/domains/health/ui/day.ts). Only what the value carries shows.
import type { SharedCycleDay } from '@reps/domain-health';
import { tHealth } from '@reps/i18n/health';

export function daySummary(day: SharedCycleDay): string {
  return [
    day.periodStart ? tHealth('health.trainer.periodStart') : null,
    day.periodEnd ? tHealth('health.trainer.periodEnd') : null,
    day.flow ? tHealth('health.history.flow', { flow: tHealth(`health.flow.${day.flow}`) }) : null,
    ...(day.symptoms ?? []).map((symptom) => tHealth(`health.symptom.${symptom}`)),
  ]
    .filter(Boolean)
    .join(', ');
}
