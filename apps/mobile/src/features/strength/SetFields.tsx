// The set form (load, unit, reps) of the native strength screens: "save set" and "edit set" in the active workout and the set
// edit on a confirmed session. Same fields and messages as apps/web/src/domains/strength/ui/ActiveWorkoutScreen.tsx.
import { toForm, type FormValues } from '@reps/app-core/strength';
import { t } from '@reps/i18n';
import { LOAD_UNITS, type SetProblem } from '@reps/domain-strength';
import { ChoiceGroup, TextField } from '@reps/ui-native';
import { useRef, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';
import { setProblemText } from './shared.ts';

export { toForm, type FormValues };
export const EMPTY: FormValues = { load: '', unit: null, reps: '' };
export const unitOptions = LOAD_UNITS.map((u) => ({ value: u, label: u }));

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
  /** The keyboard's "done" key on the last field does what the button under the form does. */
  onSubmit?: (() => void) | undefined;
}) {
  const { values, problems, onChange, hint, onSubmit } = props;
  const reps = useRef<ComponentRef<typeof TextInput>>(null);
  return (
    <>
      <TextField
        label={t('set.load')}
        value={values.load}
        keyboardType="decimal-pad"
        {...(hint ? { hint } : {})}
        returnKeyType="next"
        onSubmitEditing={() => reps.current?.focus()}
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
        ref={reps}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        label={t('set.reps')}
        value={values.reps}
        keyboardType="number-pad"
        onChangeText={(reps) => onChange({ ...values, reps })}
        {...problemText(problems, 'reps')}
      />
    </>
  );
}
