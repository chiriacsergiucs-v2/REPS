// The body-stat calculator (Task 349; SCR-147; web: body/ui/BodyCalculatorScreen.tsx). Stateless: nothing is saved, sent
// or logged. A bad field shows its typed message and no value is clamped; numbers are shown in ro-RO.
import {
  ACTIVITY_FACTORS,
  basalMetabolicRate,
  bodyMassIndex,
  dailyEnergyNeed,
  parseBodyStatsForm,
  type BodyStatsField,
  type BodyStatsFieldErrors,
  type BodyStatsForm,
} from '@reps/domain-body';
import { formatDecimal, t } from '@reps/i18n';
import { tS1 } from '@reps/i18n/screens-s1';
import {
  AppText,
  BackControl,
  Button,
  Card,
  ChoiceGroup,
  Screen,
  StatusBanner,
  TextField,
  useAnnounce,
  useSubmitErrors,
  useTheme,
  type SubmitAttempt,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { Keyboard, View } from 'react-native';
import { MEASUREMENTS_HREF } from '../routes.ts';

/** In the order of the form, so the first one is the first invalid field. */
const ERRORS = {
  ageYears: 'calc.error.age',
  heightCm: 'calc.error.number',
  weightKg: 'calc.error.number',
  sex: 'calc.error.sex',
  activityFactor: 'calc.error.effort',
} as const satisfies Record<BodyStatsField, string>;
const FIELDS = Object.keys(ERRORS) as BodyStatsField[];
const EMPTY: BodyStatsForm = { age: '', height: '', weight: '', sex: null, activityFactor: null };

const back = () => (router.canGoBack() ? router.back() : router.replace(MEASUREMENTS_HREF));

type Line = { label: string; value: string };

export function BodyCalculatorScreen() {
  const theme = useTheme();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<BodyStatsFieldErrors>({});
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const [results, setResults] = useState<Line[] | null>(null);
  const [noEstimate, setNoEstimate] = useState(false);
  const fieldRef = useSubmitErrors(attempt);
  useAnnounce(results ? results.map((line) => `${line.label}: ${line.value}`).join(', ') : null);

  // A changed field drops the results, so they never stand next to values they were not made from.
  const edit = (change: Partial<BodyStatsForm>) => {
    setForm((held) => ({ ...held, ...change }));
    setResults(null);
    setNoEstimate(false);
  };
  const field = (name: BodyStatsField) => ({
    ref: fieldRef(name),
    ...(errors[name] ? { errorText: tS1(ERRORS[name]) } : {}),
  });

  const calculate = () => {
    setResults(null);
    setNoEstimate(false);
    const input = parseBodyStatsForm(form);
    if (!input.ok) {
      const wrong = FIELDS.filter((name) => input.error[name]);
      setErrors(input.error);
      return setAttempt({ messages: wrong.map((name) => tS1(ERRORS[name])), field: wrong[0] });
    }
    setErrors({});
    // The number pads have no return key, and the results come below the form.
    Keyboard.dismiss();
    const bmi = bodyMassIndex(input.value, 1);
    const bmr = basalMetabolicRate(input.value);
    const tdee = dailyEnergyNeed(input.value);
    if (!bmi.ok || !bmr.ok || !tdee.ok) return setNoEstimate(true);
    setResults([
      { label: tS1('calc.bmi'), value: formatDecimal(bmi.value, 1) },
      { label: tS1('calc.bmr'), value: tS1('calc.kcal', { value: formatDecimal(bmr.value, 0) }) },
      { label: tS1('calc.tdee'), value: tS1('calc.kcal', { value: formatDecimal(tdee.value, 0) }) },
    ]);
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={back} />
      <AppText variant="title">{tS1('calc.title')}</AppText>
      <AppText color="muted">{tS1('calc.note')}</AppText>
      <Card>
        <TextField
          label={tS1('calc.age')}
          keyboardType="number-pad"
          value={form.age}
          onChangeText={(age) => edit({ age })}
          {...field('ageYears')}
        />
        <TextField
          label={tS1('calc.height')}
          keyboardType="decimal-pad"
          value={form.height}
          onChangeText={(height) => edit({ height })}
          {...field('heightCm')}
        />
        <TextField
          label={tS1('calc.weight')}
          keyboardType="decimal-pad"
          value={form.weight}
          onChangeText={(weight) => edit({ weight })}
          {...field('weightKg')}
        />
        <ChoiceGroup
          legend={tS1('calc.sex')}
          layout="chips"
          value={form.sex}
          options={(['female', 'male'] as const).map((sex) => ({ value: sex, label: tS1(`calc.sex.${sex}`) }))}
          onChange={(sex) => edit({ sex })}
          {...field('sex')}
        />
        <ChoiceGroup
          legend={tS1('calc.effort')}
          layout="chips"
          value={form.activityFactor}
          options={ACTIVITY_FACTORS.map((factor) => ({ value: factor, label: tS1(`calc.effort.${factor}`) }))}
          onChange={(activityFactor) => edit({ activityFactor })}
          {...field('activityFactor')}
        />
        <Button label={tS1('calc.submit')} onPress={calculate} />
      </Card>
      {noEstimate ? <StatusBanner tone="error" message={tS1('calc.error.noEstimate')} /> : null}
      {results ? (
        <Card title={tS1('calc.results')}>
          {results.map((line, index) => (
            <View
              key={line.label}
              accessible
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                gap: theme.spacing.space2,
                paddingVertical: theme.spacing.space2,
                borderTopWidth: index === 0 ? 0 : 1,
                borderTopColor: theme.colors.cardBorder,
              }}
            >
              <AppText color="muted">{line.label}</AppText>
              <AppText weight="700">{line.value}</AppText>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}
