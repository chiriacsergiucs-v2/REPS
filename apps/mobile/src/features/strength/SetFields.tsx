// The set form (load, unit, reps) of the native strength screens: "save set" and "edit set" in the active workout and the set
// edit on a confirmed session. Same fields and messages as apps/web/src/domains/strength/ui/ActiveWorkoutScreen.tsx.
import { stepTyped, toForm, type FormValues } from '@reps/app-core/strength';
import { t } from '@reps/i18n';
import { LOAD_UNITS, type SetProblem } from '@reps/domain-strength';
import { ChoiceGroup, IconButton, TextField, useTheme } from '@reps/ui-native';
import { useRef, type ComponentRef, type ReactNode } from 'react';
import { View, type TextInput } from 'react-native';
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
  /** The logger's ± buttons (ADR-062); the edit forms have none. */
  steppers?: boolean | undefined;
}) {
  const { values, problems, onChange, hint, onSubmit, steppers = false } = props;
  const theme = useTheme();
  const reps = useRef<ComponentRef<typeof TextInput>>(null);
  const stepped = (field: 'load' | 'reps', amount: number, input: ReactNode) => {
    if (!steppers) return input;
    const button = (direction: 1 | -1, label: 'less' | 'more') => (
      <IconButton
        icon={direction > 0 ? 'plus' : 'minus'}
        label={t(`set.${field}.${label}`)}
        onPress={() => onChange({ ...values, [field]: stepTyped(values[field], amount, direction) })}
      />
    );
    return (
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: theme.spacing.space1 }}>
        {button(-1, 'less')}
        <View style={{ flex: 1 }}>{input}</View>
        {button(1, 'more')}
      </View>
    );
  };
  const unit = (
    <ChoiceGroup
      legend={t('set.unit')}
      value={values.unit}
      options={unitOptions}
      onChange={(unit) => onChange({ ...values, unit })}
      {...(steppers ? { layout: 'segmented' as const } : {})}
      {...problemText(problems, 'loadUnit')}
    />
  );
  const load = stepped(
    'load',
    2.5,
    <TextField
      label={t('set.load')}
      value={values.load}
      keyboardType="decimal-pad"
      {...(hint ? { hint } : {})}
      returnKeyType="next"
      onSubmitEditing={() => reps.current?.focus()}
      onChangeText={(load) => onChange({ ...values, load })}
      {...problemText(problems, 'loadValue')}
    />,
  );
  const repsField = stepped(
    'reps',
    1,
    <TextField
      ref={reps}
      returnKeyType="done"
      onSubmitEditing={onSubmit}
      label={t('set.reps')}
      value={values.reps}
      keyboardType="number-pad"
      onChangeText={(reps) => onChange({ ...values, reps })}
      {...problemText(problems, 'reps')}
    />,
  );
  if (!steppers)
    return (
      <>
        {load}
        {unit}
        {repsField}
      </>
    );
  // The logger: two compact steppers side by side, the unit below (ADR-062).
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.space2 }}>
        <View style={{ flex: 1 }}>{load}</View>
        <View style={{ flex: 1 }}>{repsField}</View>
      </View>
      {unit}
    </>
  );
}
