// SCR-067 Nutrient analysis (Task 154, PT-215; PF-019): a per-nutrient table for a day or a range, over the model
// `analyseNutrients` (Task 152, C-FO-41) and the owner-only nutrient rows. Every nutrient of the model is listed
// (`NUTRIENT_KEYS`, F-094); a nutrient no entry carries reads "necunoscut", never 0, and the count of entries without
// a value is shown next to it. There is NO comparison column: the reference source is the owner's answer to Question 99
// (EFSA values by age and sex) but no figure is entered in the repository, so none is shown. The screen sends nothing;
// the app passes `load`. No trainer view, no chart. Texts through t().
import { useState, type ReactElement } from 'react';
import { formatCivilDate, t } from '@reps/i18n';
import {
  analyseNutrients,
  formatAmount,
  NUTRIENT_UNIT,
  type DayNutrients,
  type NutrientTotal,
} from '@reps/domain-food/model';
import type { Result } from '@reps/shared/result';
import { parseCivilDate, type CivilDate } from '@reps/shared/time';
import { Button, EmptyState, LoadingState, TextField } from '../../../ui-kit/index.ts';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL } from './shared.ts';
import './food.css';

export interface AnalysisScreenProps {
  /** The civil date of today (D-306); the picker starts on today alone. */
  today: CivilDate;
  /** Reads the owner's nutrient rows for the range; the screen itself sends nothing. */
  load: (from: CivilDate, to: CivilDate) => Promise<Result<DayNutrients[], { kind: string }>>;
}

type View =
  | { phase: 'idle'; problem?: 'invalid' | 'missing' | 'failed' | 'truncated' }
  | { phase: 'loading' }
  | { phase: 'empty'; from: CivilDate; to: CivilDate }
  | { phase: 'table'; from: CivilDate; to: CivilDate; totals: NutrientTotal[] };

export function AnalysisScreen({ today, load }: AnalysisScreenProps): ReactElement {
  const [from, setFrom] = useState<string>(today);
  const [to, setTo] = useState<string>(today);
  const [view, setView] = useState<View>({ phase: 'idle' });

  const show = async (): Promise<void> => {
    const a = parseCivilDate(from);
    const b = parseCivilDate(to);
    if (!a.ok || !b.ok) return setView({ phase: 'idle', problem: 'missing' });
    if (a.value > b.value) return setView({ phase: 'idle', problem: 'invalid' });
    setView({ phase: 'loading' });
    const rows = await load(a.value, b.value);
    if (!rows.ok) return setView({ phase: 'idle', problem: rows.error.kind === 'truncated' ? 'truncated' : 'failed' });
    const analysed = analyseNutrients(rows.value, a.value, b.value);
    if (!analysed.ok) return setView({ phase: 'idle', problem: 'invalid' });
    const any = analysed.value.some((n) => n.entriesWithValue > 0 || n.incompleteCount > 0);
    setView(
      any
        ? { phase: 'table', from: a.value, to: b.value, totals: analysed.value }
        : { phase: 'empty', from: a.value, to: b.value },
    );
  };

  const problemKey =
    view.phase === 'idle' && view.problem
      ? (
          {
            invalid: 'food.report.rangeInvalid',
            missing: 'food.report.rangeMissing',
            failed: 'food.report.loadFailed',
            truncated: 'state.truncated',
          } as const
        )[view.problem]
      : null;
  const rangeText = (a: CivilDate, b: CivilDate): string =>
    t('food.report.range', { from: formatCivilDate(a, 'short'), to: formatCivilDate(b, 'short') });

  return (
    <section className="screen food">
      <h1 tabIndex={-1} className="screen__title">
        {t('food.analysis.title')}
      </h1>
      <TextField type="date" label={t('food.report.from')} value={from} onChange={setFrom} />
      <TextField type="date" label={t('food.report.to')} value={to} onChange={setTo} />
      {problemKey ? <p role="alert">{t(problemKey)}</p> : null}
      <Button variant="primary" busy={view.phase === 'loading'} onPress={() => void show()}>
        {t('food.analysis.show')}
      </Button>
      {view.phase === 'loading' ? <LoadingState rows={3} /> : null}
      {view.phase === 'empty' ? (
        <>
          <p>{rangeText(view.from, view.to)}</p>
          <EmptyState text={t('food.analysis.empty')} />
        </>
      ) : null}
      {view.phase === 'table' ? (
        <article aria-label={t('food.analysis.title')}>
          <p>{rangeText(view.from, view.to)}</p>
          <table className="report__table">
            <caption>{t('food.analysis.title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('food.analysis.col.nutrient')}</th>
                <th scope="col">{t('food.analysis.col.total')}</th>
                <th scope="col">{t('food.analysis.col.incomplete')}</th>
              </tr>
            </thead>
            <tbody>
              {view.totals.map((n) => (
                <tr key={n.nutrient}>
                  <th scope="row">{t(NUTRIENT_LABEL[n.nutrient])}</th>
                  <td>
                    {n.total === null
                      ? t('food.report.unknown')
                      : `${formatAmount(n.total)} ${t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[n.nutrient]])}`}
                  </td>
                  <td>{String(n.incompleteCount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      ) : null}
    </section>
  );
}
