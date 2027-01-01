// The new-account setup wizard: six steps and the blocked state, each skippable.
// Nothing is written before the confirm of the last step; skipping and closing only record the wizard as seen (C-ID
// onboarding flag, Task 479). A skipped screening question counts as yes.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  aboutProblems,
  ACTIVITY_FACTORS,
  ACTIVITY_KEYS,
  deriveWizard,
  EMPTY,
  EQUIPMENT,
  PRESETS,
  presetHint,
  SCREENING,
  setupPlan,
  TITLES,
  toggled,
  TOTAL,
  WEEKDAYS,
  type Answers,
} from '@reps/app-core/onboarding';
import type { FailedId, PresetId, SetupOutcome, SetupPlan } from '@reps/app-core/onboarding-presets';
import { pendingKey, runWithPending } from '@reps/backend';
import { t } from '@reps/i18n';
import { tHealth } from '@reps/i18n/health';
import { Banner, BottomSheet, Button, Checkbox, Chip, ChoiceGroup, NumberField } from '../ui-kit/index.ts';
import { applySetup } from './onboarding-presets.ts';
import { href } from './router.tsx';
import { PATHS } from './routes.ts';
import { useServices } from './services.tsx';
import './onboarding.css';

export function OnboardingSheet({ onDone }: { onDone(): void }): ReactElement | null {
  const { account, data, now } = useServices();
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Answers>(EMPTY);
  const [unticked, setUnticked] = useState<PresetId[]>([]);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  // The result screen, and the plan it came from for a retry.
  const [result, setResult] = useState<(SetupOutcome & { plan: SetupPlan }) | null>(null);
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

  const wizard = deriveWizard(answers, unticked);
  const { underAge, offerCycle, safety, proposal, available, ticked } = wizard;

  // The sheet closes at once; a command without an answer stays pending and is resent at the next launch (D-427).
  const markSeen = (): void => {
    void runWithPending(pendingKey(account.id, 'identity_mark_onboarding_seen'), {}, (operationId) =>
      data.identity.markOnboardingSeen({ operationId, accountId: account.id }),
    );
  };
  const skip = (): void => {
    if (busy) return;
    markSeen();
    onDone();
  };

  // The wizard counts as seen after a run with no failure, or when the user dismisses it.
  const run = async (plan: SetupPlan, only?: readonly FailedId[], skippedBefore: FailedId[] = []): Promise<void> => {
    setBusy(true);
    const done = await applySetup(plan, { accountId: account.id, data, now: now() }, only);
    const skipped = [...new Set([...skippedBefore, ...done.skipped])];
    setBusy(false);
    if (done.failed.length === 0) markSeen();
    if (done.failed.length === 0 && skipped.length === 0) onDone();
    else setResult({ failed: done.failed, skipped, plan });
  };
  /** Closing the result screen; after a failure this is the explicit dismissal. */
  const close = (): void => {
    if (busy) return;
    if (result && result.failed.length > 0) markSeen();
    onDone();
  };

  const confirm = async (): Promise<void> => {
    if (busy) return;
    await run(setupPlan(answers, wizard));
  };

  const next = (): void => {
    if (index === 1 && Object.values(aboutProblems(answers)).some(Boolean)) return setChecked(true);
    setIndex(index + 1);
  };

  if (result) {
    const names = (ids: FailedId[]) => ids.map((id) => t(`onboarding.preset.${id}`)).join(', ');
    return (
      <BottomSheet
        open
        title={t('onboarding.title')}
        onClose={close}
        footer={
          <>
            {result.failed.length > 0 ? (
              <Button
                variant="primary"
                busy={busy}
                onPress={() => !busy && void run(result.plan, result.failed, result.skipped)}
              >
                {t('onboarding.retry')}
              </Button>
            ) : null}
            <Button variant={result.failed.length > 0 ? 'secondary' : 'primary'} onPress={close}>
              {t('onboarding.done')}
            </Button>
          </>
        }
      >
        {result.failed.length > 0 ? (
          <Banner tone="error" alert text={t('onboarding.failed', { list: names(result.failed) })} />
        ) : null}
        {result.skipped.length > 0 ? (
          <Banner tone="info" text={t('onboarding.skipped', { list: names(result.skipped) })} />
        ) : null}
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
              {...(problems.height ? { error: t('onboarding.height.error') } : {})}
            />
            <NumberField
              label={t('onboarding.weight')}
              value={answers.weight}
              onChange={(weight) => set({ weight })}
              {...(problems.weight ? { error: t('onboarding.weight.error') } : {})}
            />
            <ChoiceGroup
              legend={t('onboarding.activityLevel')}
              appearance="radios"
              value={answers.activity}
              options={ACTIVITY_FACTORS.map((factor) => ({
                value: factor,
                label: t(`onboarding.activityLevel.${ACTIVITY_KEYS[factor]}`),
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
              legend={t('onboarding.massUnit')}
              value={answers.massUnit}
              options={(['kg', 'lb'] as const).map((value) => ({ value, label: value }))}
              onChange={(massUnit) => set({ massUnit })}
            />
            <ChoiceGroup
              legend={t('onboarding.meals')}
              value={answers.meals}
              options={(['3', '4', '5'] as const).map((value) => ({ value, label: value }))}
              onChange={(meals) => set({ meals })}
            />
            {__FEATURE_F_140__ && offerCycle ? (
              <fieldset className="onboarding__group">
                <legend className="field__label">{t('onboarding.cycle')}</legend>
                <p>{tHealth('health.consent.data')}</p>
                <p>{tHealth('health.consent.what')}</p>
                <p>{tHealth('health.consent.who')}</p>
                <p>{tHealth('health.consent.withdraw')}</p>
                <a className="link" href={href(PATHS.privacy)}>
                  {t('legal.privacyLink')}
                </a>
                <Checkbox
                  label={tHealth('health.consent.give')}
                  checked={answers.cycle}
                  onChange={(cycle) => set({ cycle })}
                />
              </fieldset>
            ) : null}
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
            {proposal.kind === 'targets'
              ? proposal.notices.map((notice) => (
                  <Banner key={notice} tone="info" text={t(`onboarding.notice.${notice}`)} />
                ))
              : null}
            <div>
              {PRESETS.map((id) => {
                const text = presetHint(id, answers, wizard);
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
