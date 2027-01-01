// SCR-064 Nutrition report (Task 135 over Task 134; PF-053): a range picker, a preview and a print stylesheet, so the
// browser's print dialog can save a PDF. The screen makes no request of its own: the app passes `load`, which reads the
// owner's days; the report itself is composed by the model `composeNutritionReport` (unknown stays unknown, never 0;
// kcal and kJ stay apart). No PDF or Word library, no email, no share link: the file leaves the app only through the
// browser's print action (Out of the task). Legal item 31 (OPEN-314, export rights) is a warning only. Texts through t().
import type { ReactElement } from 'react';
import { formatCivilDate, t } from '@reps/i18n';
import {
  composeNutritionReport,
  formatAmount,
  formatEnergy,
  NUTRIENT_UNIT,
  type DayMacros,
  type DayNutrients,
  type DayTotals,
  type MacroKey,
  type NutritionReport,
  dailyMacroAverages,
} from '@reps/domain-food/model';
import type { Result } from '@reps/shared/result';
import { addDays, type CivilDate } from '@reps/shared/time';
import { Button, EmptyState, LoadingState, TextField, useDocumentTitle } from '../../../ui-kit/index.ts';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL } from './shared.ts';
import { dayCountText, periodLines } from '@reps/app-core/food-range';
import { rangeText, useRangeLoad } from './use-range-load.ts';
import './food.css';

export type ReportRows = { totals: DayTotals[]; macros: DayMacros[]; nutrients: DayNutrients[] };

export interface NutritionReportScreenProps {
  /** The civil date of today (D-306); the picker starts on the last seven days. */
  today: CivilDate;
  /** Reads the owner's rows for the range; the screen itself sends nothing. */
  load: (from: CivilDate, to: CivilDate) => Promise<Result<ReportRows, { kind: string }>>;
  /** Opens the browser's print dialog; the browser's own `window.print` by default. */
  print?: () => void;
}

const MACRO_COL = {
  carbohydrate: 'food.report.col.carbohydrate',
  protein: 'food.report.col.protein',
  fat: 'food.report.col.fat',
} as const satisfies Record<MacroKey, string>;
const MACRO_ORDER: ReadonlyArray<MacroKey> = ['carbohydrate', 'protein', 'fat'];

export function NutritionReportScreen({ today, load, print }: NutritionReportScreenProps): ReactElement {
  useDocumentTitle(t('food.report.title'));
  const { box, from, setFrom, to, setTo, view, show, problemKey, fromError, toError } = useRangeLoad<
    ReportRows,
    NutritionReport
  >({
    initialFrom: addDays(today, -6),
    initialTo: today,
    load,
    compose: (rows, a, b) => {
      const composed = composeNutritionReport({ from: a, to: b, ...rows });
      if (!composed.ok) return { kind: 'invalid' };
      return composed.value.kind === 'empty' ? { kind: 'empty' } : { kind: 'ready', value: composed.value };
    },
  });

  return (
    <section ref={box} className="report">
      <div className="report__controls">
        <h1 tabIndex={-1} className="screen__title">
          {t('food.report.title')}
        </h1>
        <p className="b6-note">{t('food.report.intro')}</p>
        <div className="b6-card">
          <div className="b6-grid2">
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
          <Button variant="primary" busy={view.phase === 'loading'} onPress={() => void show()}>
            {t('food.report.show')}
          </Button>
        </div>
      </div>
      {view.phase === 'loading' ? <LoadingState rows={3} /> : null}
      {view.phase === 'empty' ? (
        <>
          <p>{rangeText(view.from, view.to)}</p>
          <EmptyState text={t('food.report.empty')} />
        </>
      ) : null}
      {view.phase === 'ready' ? <ReportPreview report={view.value} print={print} /> : null}
    </section>
  );
}

function ReportPreview({ report, print }: { report: NutritionReport; print: (() => void) | undefined }): ReactElement {
  const averages = dailyMacroAverages(report.days);
  const period = periodLines(report);
  return (
    <article aria-label={t('food.report.title')}>
      <h2 className="report__print-only">{t('food.report.title')}</h2>
      <div className="b6-card b6-days">
        <span className="badge b6-days__count">{dayCountText(report.days.length)}</span>
        <p className="b6-note">{rangeText(report.from, report.to)}</p>
        <table className="report__table">
          <caption>{t('food.report.daysHeading')}</caption>
          <thead>
            <tr>
              <th scope="col">{t('food.report.col.date')}</th>
              <th scope="col">{t('food.report.col.energy')}</th>
              {MACRO_ORDER.map((macro) => (
                <th key={macro} scope="col">
                  {t(MACRO_COL[macro])}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.days.map((day) => (
              <tr key={day.journalDate}>
                <th scope="row">{formatCivilDate(day.journalDate, 'dayMonth')}</th>
                <td>
                  {day.energy.map((line) => (
                    <div key={line.unit}>
                      {t('food.report.energyCell', {
                        value: formatEnergy(line.totalUnrounded),
                        unit: t(`food.unit.${line.unit}`),
                      })}
                    </div>
                  ))}
                </td>
                {MACRO_ORDER.map((macro) => {
                  const line = day.macros.find((m) => m.macro === macro);
                  if (!line || line.total === null)
                    return (
                      <td key={macro} className="b6-unknown">
                        {t('food.report.unknown')}
                      </td>
                    );
                  const value = formatAmount(line.total);
                  return (
                    <td key={macro}>{line.entriesWithout > 0 ? t('food.report.incomplete', { value }) : value}</td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{t('food.report.average')}</th>
              <td />
              {MACRO_ORDER.map((macro) => {
                const value = averages[macro];
                return <td key={macro}>{value === null ? t('food.report.unknown') : formatAmount(value)}</td>;
              })}
            </tr>
          </tfoot>
        </table>
      </div>
      {report.nutrients.length > 0 || period.length > 0 ? (
        <section className="b6-card" aria-label={t('food.report.nutrientsHeading')}>
          <h2 className="food__section-title">{t('food.report.nutrientsHeading')}</h2>
          <dl className="b6-rows">
            {period.map((line) => (
              <div key={line.label}>
                <dt>{line.label}</dt>
                <dd>{line.value}</dd>
              </div>
            ))}
          </dl>
          <ul className="b6-rows">
            {report.nutrients.map((n) => {
              const name = t(NUTRIENT_LABEL[n.nutrient]);
              if (n.total === null)
                return (
                  <li key={n.nutrient} className="b6-unknown">
                    {t('food.report.nutrientUnknown', { nutrient: name })}
                  </li>
                );
              const line = t('food.report.nutrientLine', {
                nutrient: name,
                amount: formatAmount(n.total),
                unit: t(AMOUNT_UNIT_KEY[NUTRIENT_UNIT[n.nutrient]]),
              });
              return (
                <li key={n.nutrient}>
                  {n.incompleteCount > 0
                    ? t('food.report.nutrientIncomplete', { line, n: String(n.incompleteCount) })
                    : line}
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
      <p className="b6-note b6-centre">{t('food.report.note')}</p>
      <div className="report__controls">
        <Button variant="primary" onPress={() => (print ?? (() => window.print()))()}>
          {t('food.report.print')}
        </Button>
      </div>
    </article>
  );
}
