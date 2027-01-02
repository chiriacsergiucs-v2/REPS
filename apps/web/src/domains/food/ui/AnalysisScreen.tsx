// SCR-067 Nutrient analysis (Task 154, PT-215; PF-019): a per-nutrient table for a day or a range, over the model
// `analyseNutrients` (Task 152, C-FO-41) and the owner-only nutrient rows. Every nutrient of the model is listed
// (`NUTRIENT_KEYS`, F-094); a nutrient no entry carries reads "necunoscut", never 0, and the count of entries without
// a value is shown next to it. There is NO comparison column: the reference source is the owner's answer to Question 99
// (EFSA values by age and sex) but no figure is entered in the repository, so none is shown. The screen sends nothing;
// the app passes `load`. No trainer view, no chart. Texts through t().
import type { ReactElement } from 'react';
import { pluralText, t } from '@reps/i18n';
import {
  analyseNutrients,
  formatAmount,
  NUTRIENT_UNIT,
  type DayNutrients,
  type NutrientTotal,
} from '@reps/domain-food/model';
import type { Result } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { Button, EmptyState, LoadingState, TextField, useDocumentTitle, HeroImage } from '../../../ui-kit/index.ts';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL } from './shared.ts';
import { rangeText, useRangeLoad } from './use-range-load.ts';
import './food.css';

export interface AnalysisScreenProps {
  /** The civil date of today (D-306); the picker starts on today alone. */
  today: CivilDate;
  /** Reads the owner's nutrient rows for the range; the screen itself sends nothing. */
  load: (from: CivilDate, to: CivilDate) => Promise<Result<DayNutrients[], { kind: string }>>;
}

export function AnalysisScreen({ today, load }: AnalysisScreenProps): ReactElement {
  useDocumentTitle(t('food.analysis.title'));
  const { box, from, setFrom, to, setTo, view, show, problemKey, fromError, toError } = useRangeLoad<
    DayNutrients[],
    NutrientTotal[]
  >({
    initialFrom: today,
    initialTo: today,
    load,
    compose: (rows, a, b) => {
      const analysed = analyseNutrients(rows, a, b);
      if (!analysed.ok) return { kind: 'invalid' };
      const any = analysed.value.some((n) => n.entriesWithValue > 0 || n.incompleteCount > 0);
      return any ? { kind: 'ready', value: analysed.value } : { kind: 'empty' };
    },
  });

  return (
    <section ref={box} className="screen food">
      <div className="screen-header b7-head">
        <div className="screen-header__text">
          <p className="b7-eyebrow">{t('nav.food')}</p>
          <h1 tabIndex={-1} className="screen__title">
            {t('food.analysis.title')}
          </h1>
        </div>
        <HeroImage art="analiza-nutrientilor" variant="thumb" />
      </div>
      <div className="card b7-form">
        <div className="b7-dates">
          <TextField
            type="date"
            label={t('food.report.from')}
            value={from}
            onChange={setFrom}
            {...(fromError ? { error: fromError } : {})}
          />
          <TextField
            type="date"
            label={t('food.report.to')}
            value={to}
            onChange={setTo}
            {...(toError ? { error: toError } : {})}
          />
        </div>
        {problemKey ? <p role="alert">{t(problemKey)}</p> : null}
        <Button variant="primary" icon="chart" busy={view.phase === 'loading'} onPress={() => void show()}>
          {t('food.analysis.show')}
        </Button>
      </div>
      {view.phase === 'loading' ? <LoadingState rows={3} /> : null}
      {view.phase === 'empty' ? (
        <>
          <p>{rangeText(view.from, view.to)}</p>
          <EmptyState text={t('food.analysis.empty')} />
        </>
      ) : null}
      {view.phase === 'ready' ? (
        <article className="card" aria-label={t('food.analysis.title')}>
          <p className="b7-range">{rangeText(view.from, view.to)}</p>
          <table className="report__table b7-table">
            <caption className="visually-hidden">{t('food.analysis.title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('food.analysis.col.nutrient')}</th>
                <th scope="col">{t('food.analysis.col.total')}</th>
                <th scope="col">{t('food.analysis.col.incomplete')}</th>
              </tr>
            </thead>
            <tbody>
              {view.value.map((n) => (
                <tr key={n.nutrient}>
                  <th scope="row">{t(NUTRIENT_LABEL[n.nutrient])}</th>
                  <td className={n.total === null ? 'b7-unknown' : 'b7-total'}>
                    {n.total === null
                      ? t('food.report.unknown')
                      : `${formatAmount(n.total)} ${t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[n.nutrient]])}`}
                  </td>
                  <td>{pluralText(t('food.analysis.entries', { n: String(n.incompleteCount) }), n.incompleteCount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </article>
      ) : null}
    </section>
  );
}
