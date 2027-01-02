// The body-stat calculator (Task 349, PT-706; SCR-147, RT-111). Stateless: nothing is saved, sent or logged. A bad field
// shows its typed message and no value is clamped; numbers are shown in ro-RO.
import { useState, type ReactElement } from 'react';
import { formatDecimal } from '@reps/i18n';
import { tS1, type ScreensS1Key } from '@reps/i18n/screens-s1';
import {
  ACTIVITY_FACTORS,
  basalMetabolicRate,
  bodyMassIndex,
  dailyEnergyNeed,
  parseBodyStatsForm,
  type ActivityFactor,
  type BodySex,
  type BodyStatsField,
  type BodyStatsFieldErrors,
  type BodyStatsForm,
} from '@reps/domain-body/model';
import type { Decimal } from '@reps/shared/decimal';
import { Button, ChoiceGroup, focusFirstInvalid, ScreenTitle, TextField } from '../../../ui-kit/index.ts';
import './body.css';

const ERRORS: Readonly<Record<BodyStatsField, ScreensS1Key>> = {
  ageYears: 'calc.error.age',
  heightCm: 'calc.error.number',
  weightKg: 'calc.error.number',
  sex: 'calc.error.sex',
  activityFactor: 'calc.error.effort',
};
const EMPTY: BodyStatsForm = { age: '', height: '', weight: '', sex: null, activityFactor: null };

type Results = { bmi: Decimal; bmr: Decimal; tdee: Decimal };

export function BodyCalculatorScreen(): ReactElement {
  const [form, setForm] = useState<BodyStatsForm>(EMPTY);
  const [errors, setErrors] = useState<BodyStatsFieldErrors>({});
  const [results, setResults] = useState<Results | null>(null);
  const [noEstimate, setNoEstimate] = useState(false);

  // A changed field drops the results, so they never stand next to values they were not made from.
  const edit = (change: Partial<BodyStatsForm>) => {
    setForm((held) => ({ ...held, ...change }));
    setResults(null);
    setNoEstimate(false);
  };
  const error = (field: BodyStatsField) => (errors[field] ? { error: tS1(ERRORS[field] as 'calc.error.age') } : {});

  const calculate = (element: HTMLFormElement) => {
    setResults(null);
    setNoEstimate(false);
    const input = parseBodyStatsForm(form);
    if (!input.ok) {
      setErrors(input.error);
      setTimeout(() => focusFirstInvalid(element), 0);
      return;
    }
    setErrors({});
    const bmi = bodyMassIndex(input.value, 1);
    const bmr = basalMetabolicRate(input.value);
    const tdee = dailyEnergyNeed(input.value);
    if (!bmi.ok || !bmr.ok || !tdee.ok) return setNoEstimate(true);
    setResults({ bmi: bmi.value, bmr: bmr.value, tdee: tdee.value });
  };

  return (
    <div className="screen body-measure">
      <ScreenTitle>{tS1('calc.title')}</ScreenTitle>
      <p>{tS1('calc.note')}</p>
      <form
        className="card"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          calculate(event.currentTarget);
        }}
      >
        <TextField
          label={tS1('calc.age')}
          inputMode="numeric"
          value={form.age}
          onChange={(age) => edit({ age })}
          {...error('ageYears')}
        />
        <TextField
          label={tS1('calc.height')}
          inputMode="decimal"
          value={form.height}
          onChange={(height) => edit({ height })}
          {...error('heightCm')}
        />
        <TextField
          label={tS1('calc.weight')}
          inputMode="decimal"
          value={form.weight}
          onChange={(weight) => edit({ weight })}
          {...error('weightKg')}
        />
        <ChoiceGroup<BodySex>
          legend={tS1('calc.sex')}
          value={form.sex}
          options={(['female', 'male'] as const).map((sex) => ({ value: sex, label: tS1(`calc.sex.${sex}`) }))}
          onChange={(sex) => edit({ sex })}
          {...error('sex')}
        />
        <ChoiceGroup<ActivityFactor>
          legend={tS1('calc.effort')}
          value={form.activityFactor}
          options={ACTIVITY_FACTORS.map((factor) => ({ value: factor, label: tS1(`calc.effort.${factor}`) }))}
          onChange={(activityFactor) => edit({ activityFactor })}
          {...error('activityFactor')}
        />
        <Button variant="primary" type="submit">
          {tS1('calc.submit')}
        </Button>
      </form>
      {noEstimate ? (
        <p role="alert" className="field__error">
          {tS1('calc.error.noEstimate')}
        </p>
      ) : null}
      <div role="status">
        {results ? (
          <section className="card" aria-labelledby="calc-results">
            <h2 id="calc-results">{tS1('calc.results')}</h2>
            <dl>
              <dt>{tS1('calc.bmi')}</dt>
              <dd>{formatDecimal(results.bmi, 1)}</dd>
              <dt>{tS1('calc.bmr')}</dt>
              <dd>{tS1('calc.kcal', { value: formatDecimal(results.bmr, 0) })}</dd>
              <dt>{tS1('calc.tdee')}</dt>
              <dd>{tS1('calc.kcal', { value: formatDecimal(results.tdee, 0) })}</dd>
            </dl>
          </section>
        ) : null}
      </div>
    </div>
  );
}
