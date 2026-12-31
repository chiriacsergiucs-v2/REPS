// The cycle screens' form fields, day line and command wording, once for the web and the Expo app (ADR-041).
import type { CycleEntry, CycleEntryInput, Flow, HealthCommandError, SharedCycleDay } from '@reps/domain-health';
import { t } from '@reps/i18n';
import { tHealth } from '@reps/i18n/health';

export type Fields = Omit<CycleEntryInput, 'journalDate' | 'note' | 'flow'> & { note: string; flow: Flow | 'none' };

const EMPTY: Fields = { periodStart: false, periodEnd: false, flow: 'none', symptoms: [], note: '' };

export const fieldsOf = (entry: CycleEntry | undefined): Fields =>
  entry
    ? {
        periodStart: entry.periodStart,
        periodEnd: entry.periodEnd,
        flow: entry.flow ?? 'none',
        symptoms: entry.symptoms,
        note: entry.note ?? '',
      }
    : EMPTY;

export const sameFields = (a: Fields, b: Fields): boolean =>
  a.periodStart === b.periodStart &&
  a.periodEnd === b.periodEnd &&
  a.flow === b.flow &&
  a.note === b.note &&
  a.symptoms.length === b.symptoms.length &&
  a.symptoms.every((s) => b.symptoms.includes(s));

/** One logged day as a line of text. Only what the value carries shows. */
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

/** The message of a refused cycle command. */
export const failureText = (error: HealthCommandError): string => {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unconfirmed') return t('state.unconfirmed');
  if (error.kind === 'unauthenticated') return t('auth.expired');
  return tHealth(error.kind === 'stale_revision' ? 'health.stale' : 'health.failed');
};
