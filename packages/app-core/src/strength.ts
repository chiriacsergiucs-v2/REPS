// The wording of a strength or activity command's error, once for the web and the Expo app (ADR-041).
import type { CommandError } from '@reps/backend';
import type { LoadUnit, PerformedSet, PlateResult, RevisedSet, SetProblem, StrengthError } from '@reps/domain-strength';
import { formatDecimal, pluralText, t, type MessageKey } from '@reps/i18n';
import { baseCommandMessage as sharedCommandMessage } from '@reps/i18n/command-message';
import { inputText, type Decimal } from '@reps/shared/decimal';

/**
 * The strength message of the command errors every write shares (offline, unconfirmed, unauthenticated, consent
 * required), or null for a kind the screen maps itself. Each screen's mapper asks this first, so the copies cannot
 * disagree; unconfirmed says so, as in food, instead of the generic error.
 */
export const baseCommandMessage = (error: { kind: string }): MessageKey | null =>
  sharedCommandMessage(error, 'state.unconfirmed');

/** The message of a command error that has no field of its own. */
export function commandText(error: CommandError<StrengthError>): string {
  return t(baseCommandMessage(error) ?? 'error.generic');
}

/** The same for the activity screen, which keeps the key (main table keys only). */
export function activityMessage(error: { kind: string }): MessageKey {
  return baseCommandMessage(error) ?? 'error.generic';
}

/** "37,5 kg × 8": the stored value and unit, never converted (BR-015, D-310). */
export function setSummary(set: { loadValue: Decimal; loadUnit: LoadUnit; reps: number }): string {
  return t('set.summary', { load: formatDecimal(set.loadValue), unit: set.loadUnit, reps: String(set.reps) });
}

export const setsText = (count: number): string => pluralText(t('workouts.sets', { n: String(count) }), count);

/** The message of a set field problem (F-018 E1..E3). */
export function setProblemText(problem: SetProblem): string {
  if (problem.field === 'loadUnit') return t('active.unitRequired');
  if (problem.field === 'loadValue')
    return problem.code === 'negative' ? t('active.loadNotNegative') : t('form.number');
  return problem.code === 'below_one'
    ? t('active.repsMin')
    : problem.code === 'not_integer'
      ? t('active.repsInteger')
      : t('form.number');
}

/** One line per fact: "5 kg pe fiecare parte"; "Nu se poate forma" then "Cele mai apropiate: …" (UIAC-SCR025-01/02). */
export function plateResultLines(r: PlateResult, unit: LoadUnit | null): string[] {
  const q = (d: Decimal) => [formatDecimal(d), unit ?? ''].join(' ').trim();
  switch (r.kind) {
    case 'plates':
      return [
        t('plates.result', {
          plates: r.perSide.map((p) => (p.count === 1 ? q(p.mass) : [p.count, '×', q(p.mass)].join(' '))).join(' + '),
        }),
      ];
    case 'bar_only':
      return [t('plates.barOnly')];
    case 'below_bar':
      return [t('plates.belowBar')];
    case 'cannot_be_assembled':
      return [
        t('plates.infeasible'),
        r.below && r.above
          ? t('plates.nearest', { below: q(r.below), above: q(r.above) })
          : r.below
            ? t('plates.nearestBelow', { below: q(r.below) })
            : r.above
              ? t('plates.nearestAbove', { above: q(r.above) })
              : '',
      ].filter(Boolean);
  }
}

/** A stored set as the revise command sends it. */
export const toRevised = (s: PerformedSet): RevisedSet => ({
  id: s.id,
  exerciseId: s.exerciseId,
  position: s.position,
  loadValue: s.loadValue,
  loadUnit: s.loadUnit,
  reps: s.reps,
});

/** The set form's typed values; `toForm` fills it from a set. */
export type FormValues = { load: string; unit: LoadUnit | null; reps: string };
export const toForm = (s: { loadValue: Decimal; loadUnit: LoadUnit; reps: number }): FormValues => ({
  load: inputText(s.loadValue),
  unit: s.loadUnit,
  reps: String(s.reps),
});

/** The typed number one step up or down (the logger's ± buttons, ADR-062); it never goes under zero. */
export function stepTyped(raw: string, step: number, direction: 1 | -1): string {
  const now = Number(raw.trim().replace(',', '.'));
  if (raw.trim() === '' || !Number.isFinite(now)) return direction > 0 ? String(step).replace('.', ',') : raw;
  const next = Math.round((now + direction * step) * 1000) / 1000;
  return next < 0 ? raw : String(next).replace('.', ',');
}
