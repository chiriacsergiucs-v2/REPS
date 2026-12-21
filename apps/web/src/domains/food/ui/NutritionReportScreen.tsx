// SCR-064 Nutrition report (Task 135 over Task 134; PF-053): a range picker, a preview and a print stylesheet, so the
// browser's print dialog can save a PDF. The screen makes no request of its own: the app passes `load`, which reads the
// owner's days; the report itself is composed by the model `composeNutritionReport` (unknown stays unknown, never 0;
// kcal and kJ stay apart). No PDF or Word library, no email, no share link: the file leaves the app only through the
// browser's print action (Out of the task). Legal item 31 (OPEN-314, export rights) is a warning only. Texts through t().
import { useState, type ReactElement } from 'react';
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
} from '@reps/domain-food/model';
import type { Result } from '@reps/shared/result';
import { addDays, parseCivilDate, type CivilDate } from '@reps/shared/time';
import { Button, EmptyState, LoadingState, TextField } from '../../../ui-kit/index.ts';
import { AMOUNT_UNIT_KEY, NUTRIENT_LABEL } from './shared.ts';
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

type View =
  | { phase: 'idle'; problem?: 'invalid' | 'missing' | 'failed' | 'truncated' }
  | { phase: 'loading' }
  | { phase: 'empty'; from: CivilDate; to: CivilDate }
  | { phase: 'report'; report: NutritionReport };

const MACRO_COL = {
  carbohydrate: 'food.report.col.carbohydrate',
  protein: 'food.report.col.protein',
  fat: 'food.report.col.fat',
} as const satisfies Record<MacroKey, string>;
const MACRO_ORDER: ReadonlyArray<MacroKey> = ['carbohydrate', 'protein', 'fat'];

export function NutritionReportScreen({ today, load, print }: NutritionReportScreenProps): ReactElement {
  const [from, setFrom] = useState<string>(addDays(today, -6));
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
    const composed = composeNutritionReport({ from: a.value, to: b.value, ...rows.value });
    if (!composed.ok) return setView({ phase: 'idle', problem: 'invalid' });
    setView(
      composed.value.kind === 'empty'
        ? { phase: 'empty', from: a.value, to: b.value }
        : { phase: 'report', report: composed.value },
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
    <section className="report">
      <div className="report__controls">
        <h1 tabIndex={-1} className="screen__title">
          {t('food.report.title')}
        </h1>
        <p>{t('food.report.intro')}</p>
        <TextField type="date" label={t('food.report.from')} value={from} onChange={setFrom} />
        <TextField type="date" label={t('food.report.to')} value={to} onChange={setTo} />
        {problemKey ? <p role="alert">{t(problemKey)}</p> : null}
        <Button variant="primary" busy={view.phase === 'loading'} onPress={() => void show()}>
          {t('food.report.show')}
        </Button>
      </div>
      {view.phase === 'loading' ? <LoadingState rows={3} /> : null}
      {view.phase === 'empty' ? (
        <>
          <p>{rangeText(view.from, view.to)}</p>
          <EmptyState text={t('food.report.empty')} />
        </>
      ) : null}
      {view.phase === 'report' ? <ReportPreview report={view.report} rangeText={rangeText} print={print} /> : null}
    </section>
  );
}

function ReportPreview({
  report,
  rangeText,
  print,
}: {
  report: NutritionReport;
  rangeText: (a: CivilDate, b: CivilDate) => string;
  print: (() => void) | undefined;
}): ReactElement {
  return (
    <article aria-label={t('food.report.title')}>
      <h2 className="report__print-only">{t('food.report.title')}</h2>
      <p>{rangeText(report.from, report.to)}</p>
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
              <th scope="row">{formatCivilDate(day.journalDate, 'short')}</th>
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
                if (!line || line.total === null) return <td key={macro}>{t('food.report.unknown')}</td>;
                const value = formatAmount(line.total);
                return <td key={macro}>{line.entriesWithout > 0 ? t('food.report.incomplete', { value }) : value}</td>;
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {report.nutrients.length > 0 ? (
        <section aria-label={t('food.report.nutrientsHeading')}>
          <h2>{t('food.report.nutrientsHeading')}</h2>
          <ul>
            {report.nutrients.map((n) => {
              const name = t(NUTRIENT_LABEL[n.nutrient]);
              if (n.total === null)
                return <li key={n.nutrient}>{t('food.report.nutrientUnknown', { nutrient: name })}</li>;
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
      <p>{t('food.report.note')}</p>
      <div className="report__controls">
        <Button variant="secondary" onPress={() => (print ?? (() => window.print()))()}>
          {t('food.report.print')}
        </Button>
      </div>
    </article>
  );
}
