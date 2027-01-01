// The new-account setup wizard: six steps and the blocked state, each skippable.
// The first run and the Account screen's re-run are the same sheet. Nothing is written before the confirm of the last step; skipping and closing only record the wizard as seen (C-ID
// onboarding flag, Task 479). A skipped screening question counts as yes.
import { useEffect, useRef, useState, type ReactElement } from 'react';
import {
  aboutProblems,
  ACTIVITY_FACTORS,
  ACTIVITY_KEYS,
  compareItem,
  COMPARED,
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
  type Picks,
} from '@reps/app-core/onboarding';
import {
  readExisting,
  type Existing,
  type FailedId,
  type PresetId,
  type SetupOutcome,
  type SetupPlan,
} from '@reps/app-core/onboarding-presets';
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
  // What the account already has, read on each arrival at the last step, and the picks against it.
  const [existing, setExisting] = useState<Existing | 'failed' | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [picks, setPicks] = useState<Picks>({});
  // The plan waiting for the warning that it replaces the week's meal plan.
  const [confirming, setConfirming] = useState<SetupPlan | null>(null);
  const accountId = account?.id ?? null;
  const atPresets = index === TOTAL - 1;
  useEffect(() => {
    if (!accountId || !atPresets) return;
    let live = true;
    readExisting({ accountId, data, now: now() }).then(
      (read) => live && setExisting(read),
      () => live && setExisting('failed'),
    );
    return () => {
      live = false;
    };
  }, [accountId, atPresets, attempt, data, now]);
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

  const read = existing === 'failed' ? null : existing;
  // Without the read nothing could be compared, so the confirm waits for it.
  const waiting = read === null && COMPARED.some((id) => available[id]);
  const confirm = async (): Promise<void> => {
    if (busy || waiting) return;
    const plan = setupPlan(answers, wizard, read, picks);
    if (plan.replace?.includes('meals')) return setConfirming(plan);
    await run(plan);
  };

  const retryRead = (): void => {
    setExisting(null);
    setAttempt((n) => n + 1);
  };
  // Leaving the last step drops the read and the picks: the answers may change what is compared.
  const back = (): void => {
    setExisting(null);
    setPicks({});
    setIndex(index - 1);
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

  if (confirming)
    return (
      <BottomSheet
        open
        title={t('onboarding.replacePlan.title')}
        onClose={() => setConfirming(null)}
        footer={
          <>
            <Button
              variant="primary"
              busy={busy}
              onPress={() => {
                if (busy) return;
                setConfirming(null);
                void run(confirming);
              }}
            >
              {t('onboarding.replacePlan.confirm')}
            </Button>
            <Button variant="secondary" onPress={() => setConfirming(null)}>
              {t('action.cancel')}
            </Button>
          </>
        }
      >
        <Banner tone="info" text={t('onboarding.replacePlan.text')} />
      </BottomSheet>
    );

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
          <Button
            variant="primary"
            buttonRef={primary}
            busy={busy || (last && waiting && existing !== 'failed')}
            onPress={last ? () => void confirm() : next}
          >
            {t(last ? 'onboarding.confirm' : index === 0 ? 'onboarding.start' : 'onboarding.next')}
          </Button>
          {index > 0 ? (
            <Button variant="secondary" onPress={() => !busy && back()}>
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
            {waiting && existing === 'failed' ? (
              <>
                <Banner tone="error" alert text={t('onboarding.compare.failed')} />
                <Button variant="secondary" onPress={retryRead}>
                  {t('onboarding.retry')}
                </Button>
              </>
            ) : waiting ? (
              <p role="status">{t('onboarding.compare.loading')}</p>
            ) : null}
            <div>
              {PRESETS.map((id) => {
                const text = presetHint(id, answers, wizard);
                const comparison = compareItem(id, answers, wizard, read);
                if (comparison) {
                  const item = t(`onboarding.preset.${id}`);
                  const key = id as keyof Picks;
                  return (
                    <div key={id} className="onboarding__group">
                      <h4>{item}</h4>
                      <div className="onboarding__compare">
                        {(['existing', 'suggested'] as const).map((side) => (
                          <div key={side}>
                            <p className="field__label">{t(`onboarding.compare.${side}`)}</p>
                            <ul>
                              {comparison[side].map((line, at) => (
                                <li key={at}>{line}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                      {(id === 'meals' || id === 'workouts') && text ? <p>{text}</p> : null}
                      {comparison.notes.map((note) => (
                        <p key={note}>{note}</p>
                      ))}
                      {comparison.canPick ? (
                        <ChoiceGroup
                          legend={t('onboarding.compare.choice', { item })}
                          value={picks[key] ?? 'keep'}
                          options={[
                            { value: 'keep', label: t('onboarding.compare.keep') },
                            { value: 'suggested', label: t('onboarding.compare.take') },
                          ]}
                          onChange={(choice) => setPicks((current) => ({ ...current, [key]: choice }))}
                        />
                      ) : null}
                    </div>
                  );
                }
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
