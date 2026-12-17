// The set form (load, unit, reps) of the native strength screens: "save set" and "edit set" in the active workout and the set
// edit on a confirmed session. Same fields and messages as apps/web/src/domains/strength/ui/ActiveWorkoutScreen.tsx.
import { t } from '@ritm/i18n';
import { LOAD_UNITS, type LoadUnit, type SetProblem } from '@ritm/domain-strength';
import type { Decimal } from '@ritm/shared/decimal';
import { ChoiceGroup, TextField } from '@ritm/ui-native';
import { inputText, setProblemText } from './shared.ts';

export type FormValues = { load: string; unit: LoadUnit | null; reps: string };
export const EMPTY: FormValues = { load: '', unit: null, reps: '' };
export const unitOptions = LOAD_UNITS.map((u) => ({ value: u, label: u }));

export const toForm = (s: { loadValue: Decimal; loadUnit: LoadUnit; reps: number }): FormValues => ({
  load: inputText(s.loadValue),
  unit: s.loadUnit,
  reps: String(s.reps),
});

const problemText = (
  problems: SetProblem[],
  field: SetProblem['field'],
): { errorText: string } | Record<string, never> => {
  const found = problems.find((p) => p.field === field);
  return found ? { errorText: setProblemText(found) } : {};
};

/** The set form (load, unit, reps) shared by "save set" and "edit set". */
export function SetFields(props: {
  values: FormValues;
  problems: SetProblem[];
  onChange: (values: FormValues) => void;
  hint?: string | undefined;
}) {
  const { values, problems, onChange, hint } = props;
  return (
    <>
      <TextField
        label={t('set.load')}
        value={values.load}
        keyboardType="decimal-pad"
        {...(hint ? { placeholder: hint } : {})}
        onChangeText={(load) => onChange({ ...values, load })}
        {...problemText(problems, 'loadValue')}
      />
      <ChoiceGroup
        legend={t('set.unit')}
        value={values.unit}
        options={unitOptions}
        onChange={(unit) => onChange({ ...values, unit })}
        {...problemText(problems, 'loadUnit')}
      />
      <TextField
        label={t('set.reps')}
        value={values.reps}
        keyboardType="number-pad"
        onChangeText={(reps) => onChange({ ...values, reps })}
        {...problemText(problems, 'reps')}
      />
    </>
  );
}
