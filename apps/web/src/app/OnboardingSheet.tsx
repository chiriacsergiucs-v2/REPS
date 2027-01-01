// The new-account setup wizard: six steps and the blocked state, each skippable.
// Nothing is written before the confirm of the last step; skipping and closing only record the wizard as seen (C-ID
// onboarding flag, Task 479). A skipped screening question counts as yes.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { t, type MessageKey } from '@reps/i18n';
import { compareDecimals, parseDecimalRo, type Decimal } from '@reps/shared/decimal';
import { Banner, BottomSheet, Button, Checkbox, Chip, ChoiceGroup, NumberField } from '../ui-kit/index.ts';
import {
  ACTIVITY_FACTORS,
  wizardProposal,
  wizardSafetyBlock,
  wizardWaterMl,
  type ActivityFactor,
  type BodySex,
  type WizardFocus,
  type WizardGoal,
  type WizardLevel,
  type WizardProfile,
} from '../domains/body/index.ts';
import {
  needsAgeNote,
  starterProgram,
  type ProgramPlace,
  type ProgramStyle,
  type ScheduleWeekday,
} from '../domains/strength/index.ts';
import { applySetup, energyIn, type FailedId, type PresetId, type SetupPlan } from './onboarding-presets.ts';
import { useServices } from './services.tsx';
import './onboarding.css';

const TOTAL = 6;
const PRESETS: readonly PresetId[] = ['calories', 'meals', 'workouts', 'water', 'reminders', 'dashboard'];
const ACTIVITY_KEYS: Readonly<Record<ActivityFactor, 'sedentary' | 'light' | 'moderate' | 'very' | 'extra'>> = {
  '1.2': 'sedentary',
  '1.375': 'light',
  '1.55': 'moderate',
  '1.725': 'very',
  '1.9': 'extra',
};
const SCREENING = ['pregnancy', 'eating', 'condition', 'symptoms', 'advice'] as const;
const EQUIPMENT = ['bar', 'dumbbells', 'machines', 'bands', 'bodyweight'] as const;
const WEEKDAYS: readonly ScheduleWeekday[] = [1, 2, 3, 4, 5, 6, 7];
const TITLES: Readonly<Record<number, MessageKey>> = {
  0: 'onboarding.welcome.title',
  1: 'onboarding.about.title',
  2: 'onboarding.goal.title',
  3: 'onboarding.training.title',
  4: 'onboarding.preferences.title',
  5: 'onboarding.presets.title',
};

type Answers = {
  screening: 'yes' | 'no' | null;
  sex: BodySex | null;
  age: string;
  height: string;
  weight: string;
  activity: ActivityFactor | null;
  goal: WizardGoal | null;
  focus: WizardFocus | null;
  level: WizardLevel | null;
  style: ProgramStyle | null;
  days: ScheduleWeekday[];
  place: ProgramPlace | null;
  equipment: (typeof EQUIPMENT)[number][];
  energyUnit: 'kcal' | 'kJ';
  meals: '3' | '4' | '5';
};

const EMPTY: Answers = {
  screening: null,
  sex: null,
  age: '',
  height: '',
  weight: '',
  activity: null,
  goal: null,
  focus: null,
  level: null,
  style: null,
  days: [],
  place: null,
  equipment: [],
  energyUnit: 'kcal',
  meals: '4',
};

const ageOf = (raw: string): number | null => (/^[1-9][0-9]{0,2}$/.test(raw.trim()) ? Number(raw.trim()) : null);
const measureOf = (raw: string): Decimal | null => {
  const parsed = parseDecimalRo(raw);
  return parsed.ok && compareDecimals(parsed.value, '0' as Decimal) > 0 ? parsed.value : null;
};
/** An empty field is a skipped answer; anything else must read. */
const aboutProblems = ({ age, height, weight }: Answers) => ({
  age: age.trim() !== '' && ageOf(age) === null,
  height: height.trim() !== '' && measureOf(height) === null,
  weight: weight.trim() !== '' && measureOf(weight) === null,
});

const toggled = <T,>(list: readonly T[], item: T): T[] =>
  list.includes(item) ? list.filter((other) => other !== item) : [...list, item];

export function OnboardingSheet({ onDone }: { onDone(): void }): ReactElement | null {
  const { account, data, now } = useServices();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const [unticked, setUnticked] = useState<PresetId[]>([]);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<FailedId[] | null>(null);
  // "Previous" leaves with the first step, so each step change puts focus on the primary button.
  const primary = useRef<HTMLButtonElement>(null);
  const shown = useRef(index);
  useEffect(() => {
    if (shown.current === index) return;
    shown.current = index;
    primary.current?.focus();
  }, [index]);
  if (!account) return null;

  const set = (patch: Partial<Answers>) => setAnswers((current) => ({ ...current, ...patch }));
  const last = index === TOTAL - 1;

  const profile: WizardProfile = {
    sex: answers.sex,
    ageYears: ageOf(answers.age),
    heightCm: measureOf(answers.height),
    weightKg: measureOf(answers.weight),
    activityFactor: answers.activity,
    healthFlag: answers.screening === null ? null : answers.screening === 'yes',
    goal: answers.goal,
    focus: answers.focus,
    level: answers.level,
  };
  const { ageYears } = profile;
  const underAge = ageYears !== null && ageYears < 18;
  const safety = wizardSafetyBlock(profile);
  const proposal = wizardProposal(profile);
  const level = answers.level ?? 'beginner';
  const style = answers.style ?? 'general';
  const program = starterProgram({
    level,
    style,
    place: answers.place ?? 'gym',
    days: answers.days.length || 3,
    healthFlag: profile.healthFlag,
    ageYears,
  });
  const water = wizardWaterMl(profile);
  const available: Record<PresetId, boolean> = {
    calories: proposal.kind === 'targets',
    meals: proposal.kind === 'targets',
    workouts: program !== null,
    water: water !== null,
    // Under 18 gets no preset at all (owner decision 2027-01-01).
    reminders: !underAge,
    dashboard: !underAge,
  };
  const ticked = (id: PresetId) => available[id] && !unticked.includes(id);

  // The sheet closes at once; a command without an answer stays pending and is resent at the next launch (D-427).
  const markSeen = (): void => {
    void runWithPending(pendingKey(account.id, 'identity_mark_onboarding_seen'), {}, (operationId) =>
      data.identity.markOnboardingSeen({ operationId, accountId: account.id }),
    );
  };
  const skip = (): void => {
    if (busy) return;
    if (!failed) markSeen();
    onDone();
  };

  const confirm = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    const plan: SetupPlan = {
      profile: {
        sex: profile.sex,
        ageYears,
        heightCm: profile.heightCm,
        weightKg: profile.weightKg,
        activityFactor: profile.activityFactor,
        healthFlag: profile.healthFlag !== false,
      },
    };
    if (proposal.kind === 'targets') {
      if (ticked('calories')) plan.calories = { targets: proposal, unit: answers.energyUnit };
      // A goal that gets no deficit takes the maintenance plan.
      const noDeficit = proposal.notices.some((notice) => notice.startsWith('no_deficit'));
      if (ticked('meals'))
        plan.meals = {
          goal: noDeficit ? 'maintain' : (answers.goal ?? 'maintain'),
          perDay: Number(answers.meals) as 3 | 4 | 5,
        };
    }
    if (program && ticked('workouts'))
      plan.workouts = {
        program,
        style,
        days: [...answers.days].sort(),
        placeName: t(`onboarding.place.${answers.place ?? 'gym'}`),
        equipment: answers.equipment.map((item) => t(`onboarding.equipment.${item}`)),
      };
    if (water !== null && ticked('water')) plan.water = water;
    if (ticked('reminders')) plan.reminders = true;
    if (ticked('dashboard')) plan.dashboard = answers.focus === 'training' ? 'training' : 'daily';

    const notDone = await applySetup(plan, { accountId: account.id, data, now: now() });
    markSeen();
    setBusy(false);
    if (notDone.length === 0) onDone();
    else setFailed(notDone);
  };

  const next = (): void => {
    if (index === 1 && Object.values(aboutProblems(answers)).some(Boolean)) return setChecked(true);
    setIndex(index + 1);
  };

  if (failed) {
    return (
      <BottomSheet
        open
        title={t('onboarding.title')}
        onClose={onDone}
        footer={
          <Button variant="primary" onPress={onDone}>
            {t('onboarding.done')}
          </Button>
        }
      >
        <Banner
          tone="error"
          alert
          text={t('onboarding.failed', { list: failed.map((id) => t(`onboarding.preset.${id}`)).join(', ') })}
        />
      </BottomSheet>
    );
  }

  const problems = checked ? aboutProblems(answers) : { age: false, height: false, weight: false };
  const chips = <T extends string | number>(
    legend: string,
    items: readonly T[],
    selected: readonly T[],
    label: (item: T) => string,
    onToggle: (item: T) => void,
  ) => (
    <fieldset className="onboarding__group">
      <legend className="field__label">{legend}</legend>
      <div className="onboarding__chips">
        {items.map((item) => (
          <Chip key={item} text={label(item)} selected={selected.includes(item)} onPress={() => onToggle(item)} />
        ))}
      </div>
    </fieldset>
  );

  const hint = (id: PresetId): string | undefined => {
    if (!available[id]) {
      if (safety !== null || underAge || id === 'reminders' || id === 'dashboard') return t('onboarding.unavailable');
      return t(id === 'calories' || id === 'meals' ? 'onboarding.needData' : 'onboarding.needAge');
    }
    if (id === 'calories')
      return proposal.kind === 'targets'
        ? t('onboarding.preset.calories.proposal', {
            energy: energyIn(proposal.kcal, answers.energyUnit),
            unit: t(answers.energyUnit === 'kJ' ? 'onboarding.energyUnit.kj' : 'onboarding.energyUnit.kcal'),
            protein: proposal.proteinG,
            fat: proposal.fatG,
            carbs: proposal.carbsG,
          })
        : undefined;
    if (id === 'workouts' && ageYears !== null && needsAgeNote(ageYears, style, level))
      return t('onboarding.preset.workouts.ageNote');
    return t(`onboarding.preset.${id}.hint`);
  };

  return (
    <BottomSheet
      open
      title={t('onboarding.title')}
      onClose={skip}
      footer={
        <>
          <Button variant="primary" buttonRef={primary} busy={busy} onPress={last ? () => void confirm() : next}>
            {t(last ? 'onboarding.confirm' : index === 0 ? 'onboarding.start' : 'onboarding.next')}
          </Button>
          {index > 0 ? (
            <Button variant="secondary" onPress={() => !busy && setIndex(index - 1)}>
              {t('onboarding.previous')}
            </Button>
          ) : null}
          <Button variant="text" onPress={skip}>
            {t('onboarding.skip')}
          </Button>
        </>
      }
    >
      <div className="onboarding">
        <div aria-live="polite">
          <p>{t('onboarding.progress', { step: String(index + 1), total: String(TOTAL) })}</p>
          <h3>{t(TITLES[index] ?? 'onboarding.title')}</h3>
        </div>

        {index === 0 ? (
          <>
            <p>{t('onboarding.welcome.text')}</p>
            <ul>
              {SCREENING.map((item) => (
                <li key={item}>{t(`onboarding.screening.${item}`)}</li>
              ))}
            </ul>
            <ChoiceGroup
              legend={t('onboarding.screening.question')}
              value={answers.screening}
              options={[
                { value: 'yes', label: t('onboarding.yes') },
                { value: 'no', label: t('onboarding.no') },
              ]}
              onChange={(screening) => set({ screening })}
            />
            <p>{t('onboarding.screening.hint')}</p>
          </>
        ) : null}

        {index === 1 ? (
          <>
            <p>{t('onboarding.about.text')}</p>
            <ChoiceGroup
              legend={t('onboarding.sex')}
              value={answers.sex}
              options={[
                { value: 'male', label: t('onboarding.sex.male') },
                { value: 'female', label: t('onboarding.sex.female') },
              ]}
              onChange={(sex) => set({ sex })}
            />
            <NumberField
              label={t('onboarding.age')}
              integer
              value={answers.age}
              onChange={(age) => set({ age })}
              {...(problems.age ? { error: t('onboarding.age.error') } : {})}
            />
            <NumberField
              label={t('onboarding.height')}
              value={answers.height}
              onChange={(height) => set({ height })}
              {...(problems.height ? { error: t('onboarding.number.error') } : {})}
            />
            <NumberField
              label={t('onboarding.weight')}
              value={answers.weight}
              onChange={(weight) => set({ weight })}
              {...(problems.weight ? { error: t('onboarding.number.error') } : {})}
            />
            <ChoiceGroup
              legend={t('onboarding.activity')}
              appearance="radios"
              value={answers.activity}
              options={ACTIVITY_FACTORS.map((factor) => ({
                value: factor,
                label: t(`onboarding.activity.${ACTIVITY_KEYS[factor]}`),
              }))}
              onChange={(activity) => set({ activity })}
            />
          </>
        ) : null}

        {index === 2 ? (
          <>
            <p>{t('onboarding.goal.text')}</p>
            <ChoiceGroup
              legend={t('onboarding.goal')}
              appearance="radios"
              value={answers.goal}
              options={(['lose', 'maintain', 'gain'] as const).map((value) => ({
                value,
                label: t(`onboarding.goal.${value}`),
              }))}
              onChange={(goal) => set({ goal })}
            />
            <ChoiceGroup
              legend={t('onboarding.focus')}
              value={answers.focus}
              options={(['food', 'training', 'both'] as const).map((value) => ({
                value,
                label: t(`onboarding.focus.${value}`),
              }))}
              onChange={(focus) => set({ focus })}
            />
          </>
        ) : null}

        {index === 3 ? (
          <>
            <ChoiceGroup
              legend={t('onboarding.level')}
              value={answers.level}
              options={(['beginner', 'intermediate', 'advanced'] as const).map((value) => ({
                value,
                label: t(`onboarding.level.${value}`),
              }))}
              onChange={(value) => set({ level: value })}
            />
            <ChoiceGroup
              legend={t('onboarding.style')}
              value={answers.style}
              options={(['strength', 'athletic', 'general'] as const).map((value) => ({
                value,
                label: t(`onboarding.style.${value}`),
              }))}
              onChange={(value) => set({ style: value })}
            />
            {chips(
              t('onboarding.days'),
              WEEKDAYS,
              answers.days,
              (day) => t(`onboarding.day.${day}`),
              (day) => set({ days: toggled(answers.days, day) }),
            )}
            <ChoiceGroup
              legend={t('onboarding.place')}
              value={answers.place}
              options={(['gym', 'home'] as const).map((value) => ({ value, label: t(`onboarding.place.${value}`) }))}
              onChange={(place) => set({ place })}
            />
            {chips(
              t('onboarding.equipment'),
              EQUIPMENT,
              answers.equipment,
              (item) => t(`onboarding.equipment.${item}`),
              (item) => set({ equipment: toggled(answers.equipment, item) }),
            )}
          </>
        ) : null}

        {index === 4 ? (
          <>
            <ChoiceGroup
              legend={t('onboarding.energyUnit')}
              value={answers.energyUnit}
              options={[
                { value: 'kcal', label: t('onboarding.energyUnit.kcal') },
                { value: 'kJ', label: t('onboarding.energyUnit.kj') },
              ]}
              onChange={(energyUnit) => set({ energyUnit })}
            />
            <ChoiceGroup
              legend={t('onboarding.meals')}
              value={answers.meals}
              options={(['3', '4', '5'] as const).map((value) => ({ value, label: value }))}
              onChange={(meals) => set({ meals })}
            />
          </>
        ) : null}

        {last ? (
          <>
            <p>{t('onboarding.presets.text')}</p>
            {underAge ? (
              <Banner tone="info" text={t('onboarding.underAge')} />
            ) : safety === 'health' ? (
              <Banner tone="info" text={t('onboarding.blocked')} />
            ) : null}
            <div>
              {PRESETS.map((id) => {
                const text = hint(id);
                return (
                  <Checkbox
                    key={id}
                    label={t(`onboarding.preset.${id}`)}
                    checked={ticked(id)}
                    locked={!available[id] || busy}
                    {...(text ? { hint: text } : {})}
                    onChange={() => setUnticked((current) => toggled(current, id))}
                  />
                );
              })}
            </div>
            <p>{t('onboarding.presets.footnote')}</p>
          </>
        ) : null}
      </div>
    </BottomSheet>
  );
}
