// The new-account setup wizard on the phone: the six steps and the blocked state of the web wizard
// (apps/web/src/app/OnboardingSheet.tsx); the rules and the writes are shared (`@reps/app-core/onboarding*`).
// The first run and the Account screen's re-run are the same sheet. Nothing is written before the confirm of the last step; skipping and closing only record the wizard as seen.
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
  applySetup,
  readExisting,
  type Existing,
  type FailedId,
  type PresetId,
  type SetupOutcome,
  type SetupPlan,
} from '@reps/app-core/onboarding-presets';
import { healthData } from '@reps/domain-health';
import { foodData } from '@reps/domain-food';
import { strengthData } from '@reps/domain-strength';
import { FEATURE_F_140 } from '../feature-constants.ts';
import { t } from '@reps/i18n';
import { tHealth } from '@reps/i18n/health';
import {
  AppText,
  Banner,
  BottomSheet,
  Button,
  Checkbox,
  Chip,
  ChoiceGroup,
  TextButton,
  TextField,
  useAnnounce,
  useTheme,
} from '@reps/ui-native';
import { router, usePathname } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useAccount, useSession } from '../../session/session.tsx';
import { CLIENT_HOME_REGISTRY } from '../dashboard/registries.ts';
import { nowInstant } from '../journal-context.ts';
import { PRIVACY_HREF } from '../routes.ts';

export function OnboardingSheet({ onDone }: { onDone(): void }) {
  const account = useAccount();
  const { identity } = useSession();
  const theme = useTheme();
  const path = usePathname();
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
  const atPresets = index === TOTAL - 1;
  useEffect(() => {
    if (!atPresets) return;
    let live = true;
    readExisting({
      accountId: account.id,
      data: { food: foodData, identity, strength: strengthData },
      now: nowInstant(),
    }).then(
      (read) => live && setExisting(read),
      () => live && setExisting('failed'),
    );
    return () => {
      live = false;
    };
  }, [account.id, atPresets, attempt, identity]);
  const progress = t('onboarding.progress', { step: String(index + 1), total: String(TOTAL) });
  const heading = t(TITLES[index] ?? 'onboarding.title');
  useAnnounce(`${progress}. ${heading}`, { everywhere: true, onMount: false });
  // The sheet covers every route, so it steps aside while the privacy notice is read; the answers stay.
  const open = path !== PRIVACY_HREF;

  const set = (patch: Partial<Answers>) => setAnswers((current) => ({ ...current, ...patch }));
  const last = index === TOTAL - 1;
  const wizard = deriveWizard(answers, unticked);
  const { underAge, offerCycle, safety, proposal, available, ticked } = wizard;

  // The sheet closes at once; a command without an answer stays pending and is resent at the next launch (D-427).
  const markSeen = (): void => {
    void runWithPending(pendingKey(account.id, 'identity_mark_onboarding_seen'), {}, (operationId) =>
      identity.markOnboardingSeen({ operationId, accountId: account.id }),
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
    const done = await applySetup(
      plan,
      {
        accountId: account.id,
        data: { food: foodData, identity, strength: strengthData },
        now: nowInstant(),
        runner: { pendingKey, runWithPending },
        cycle: FEATURE_F_140 ? healthData : undefined,
        homeRegistry: async () => CLIENT_HOME_REGISTRY,
      },
      only,
    );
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
  const confirm = (): void => {
    if (busy || waiting) return;
    const plan = setupPlan(answers, wizard, read, picks);
    if (plan.replace?.includes('meals')) return setConfirming(plan);
    void run(plan);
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
        open={open}
        title={t('onboarding.title')}
        onClose={close}
        closeOnBackdrop={false}
        footer={
          <>
            {result.failed.length > 0 ? (
              <Button
                label={t('onboarding.retry')}
                disabled={busy}
                onPress={() => void run(result.plan, result.failed, result.skipped)}
              />
            ) : null}
            <Button
              label={t('onboarding.done')}
              variant={result.failed.length > 0 ? 'secondary' : 'primary'}
              disabled={busy}
              onPress={close}
            />
          </>
        }
      >
        {result.failed.length > 0 ? (
          <Banner tone="error" text={t('onboarding.failed', { list: names(result.failed) })} />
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
        open={open}
        title={t('onboarding.replacePlan.title')}
        onClose={() => setConfirming(null)}
        closeOnBackdrop={false}
        footer={
          <>
            <Button
              label={t('onboarding.replacePlan.confirm')}
              disabled={busy}
              onPress={() => {
                setConfirming(null);
                void run(confirming);
              }}
            />
            <Button label={t('action.cancel')} variant="secondary" onPress={() => setConfirming(null)} />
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
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText>{legend}</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
        {items.map((item) => (
          <Chip key={item} text={label(item)} selected={selected.includes(item)} onPress={() => onToggle(item)} />
        ))}
      </View>
    </View>
  );

  return (
    <BottomSheet
      open={open}
      title={t('onboarding.title')}
      onClose={skip}
      closeOnBackdrop={false}
      contentKey={index}
      footer={
        <>
          <Button
            label={t(last ? 'onboarding.confirm' : index === 0 ? 'onboarding.start' : 'onboarding.next')}
            disabled={busy || (last && waiting)}
            onPress={last ? confirm : next}
          />
          {index > 0 ? (
            <Button label={t('onboarding.previous')} variant="secondary" disabled={busy} onPress={back} />
          ) : null}
          <TextButton label={t('onboarding.skip')} tone="ink" disabled={busy} onPress={skip} />
        </>
      }
    >
      <View style={{ gap: theme.spacing.space4 }}>
        <View>
          <AppText variant="caption" color="muted">
            {progress}
          </AppText>
          <AppText variant="title" accessibilityRole="header">
            {heading}
          </AppText>
        </View>

        {index === 0 ? (
          <>
            <AppText>{t('onboarding.welcome.text')}</AppText>
            <View style={{ gap: theme.spacing.space1 }}>
              {SCREENING.map((item) => (
                <AppText key={item}>{['•', t(`onboarding.screening.${item}`)].join(' ')}</AppText>
              ))}
            </View>
            <ChoiceGroup<'yes' | 'no'>
              legend={t('onboarding.screening.question')}
              value={answers.screening}
              options={[
                { value: 'yes', label: t('onboarding.yes') },
                { value: 'no', label: t('onboarding.no') },
              ]}
              onChange={(screening) => set({ screening })}
            />
            <AppText>{t('onboarding.screening.hint')}</AppText>
          </>
        ) : null}

        {index === 1 ? (
          <>
            <AppText>{t('onboarding.about.text')}</AppText>
            <ChoiceGroup<'male' | 'female'>
              legend={t('onboarding.sex')}
              value={answers.sex}
              options={[
                { value: 'male', label: t('onboarding.sex.male') },
                { value: 'female', label: t('onboarding.sex.female') },
              ]}
              onChange={(sex) => set({ sex })}
            />
            <TextField
              label={t('onboarding.age')}
              keyboardType="number-pad"
              value={answers.age}
              onChangeText={(age) => set({ age })}
              {...(problems.age ? { errorText: t('onboarding.age.error') } : {})}
            />
            <TextField
              label={t('onboarding.height')}
              keyboardType="decimal-pad"
              value={answers.height}
              onChangeText={(height) => set({ height })}
              {...(problems.height ? { errorText: t('onboarding.height.error') } : {})}
            />
            <TextField
              label={t('onboarding.weight')}
              keyboardType="decimal-pad"
              value={answers.weight}
              onChangeText={(weight) => set({ weight })}
              {...(problems.weight ? { errorText: t('onboarding.weight.error') } : {})}
            />
            <ChoiceGroup
              legend={t('onboarding.activityLevel')}
              layout="stack"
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
            <AppText>{t('onboarding.goal.text')}</AppText>
            <ChoiceGroup
              legend={t('onboarding.goal')}
              layout="stack"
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
              onChange={(level) => set({ level })}
            />
            <ChoiceGroup
              legend={t('onboarding.style')}
              value={answers.style}
              options={(['strength', 'athletic', 'general'] as const).map((value) => ({
                value,
                label: t(`onboarding.style.${value}`),
              }))}
              onChange={(style) => set({ style })}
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
            <ChoiceGroup<'kcal' | 'kJ'>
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
            {FEATURE_F_140 && offerCycle ? (
              <View style={{ gap: theme.spacing.space2 }}>
                <AppText weight="600">{t('onboarding.cycle')}</AppText>
                <AppText>{tHealth('health.consent.data')}</AppText>
                <AppText>{tHealth('health.consent.what')}</AppText>
                <AppText>{tHealth('health.consent.who')}</AppText>
                <AppText>{tHealth('health.consent.withdraw')}</AppText>
                <TextButton label={t('legal.privacyLink')} onPress={() => router.push(PRIVACY_HREF)} />
                <Checkbox
                  label={tHealth('health.consent.give')}
                  checked={answers.cycle}
                  onChange={(cycle) => set({ cycle })}
                />
              </View>
            ) : null}
          </>
        ) : null}

        {last ? (
          <>
            <AppText>{t('onboarding.presets.text')}</AppText>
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
                <Banner tone="error" text={t('onboarding.compare.failed')} />
                <Button label={t('onboarding.retry')} variant="secondary" onPress={retryRead} />
              </>
            ) : waiting ? (
              <AppText color="muted">{t('onboarding.compare.loading')}</AppText>
            ) : null}
            <View>
              {PRESETS.map((id) => {
                const hint = presetHint(id, answers, wizard);
                const comparison = compareItem(id, answers, wizard, read);
                if (comparison) {
                  const item = t(`onboarding.preset.${id}`);
                  const key = id as keyof Picks;
                  return (
                    <View key={id} style={{ gap: theme.spacing.space2, marginBottom: theme.spacing.space4 }}>
                      <AppText weight="600" accessibilityRole="header">
                        {item}
                      </AppText>
                      <View style={{ flexDirection: 'row', gap: theme.spacing.space2 }}>
                        {(['existing', 'suggested'] as const).map((side) => (
                          <View key={side} style={{ flex: 1, gap: theme.spacing.space1 }}>
                            <AppText variant="caption" color="muted">
                              {t(`onboarding.compare.${side}`)}
                            </AppText>
                            {comparison[side].map((line, at) => (
                              <AppText key={at}>{line}</AppText>
                            ))}
                          </View>
                        ))}
                      </View>
                      {(id === 'meals' || id === 'workouts') && hint ? <AppText>{hint}</AppText> : null}
                      {comparison.notes.map((note) => (
                        <AppText key={note}>{note}</AppText>
                      ))}
                      {comparison.canPick ? (
                        <ChoiceGroup<'keep' | 'suggested'>
                          legend={t('onboarding.compare.choice', { item })}
                          layout="stack"
                          value={picks[key] ?? 'keep'}
                          options={[
                            { value: 'keep', label: t('onboarding.compare.keep') },
                            { value: 'suggested', label: t('onboarding.compare.take') },
                          ]}
                          onChange={(choice) => setPicks((current) => ({ ...current, [key]: choice }))}
                        />
                      ) : null}
                    </View>
                  );
                }
                return (
                  <Checkbox
                    key={id}
                    label={t(`onboarding.preset.${id}`)}
                    checked={ticked(id)}
                    disabled={!available[id] || busy}
                    {...(hint ? { hint } : {})}
                    onChange={() => setUnticked((current) => toggled(current, id))}
                  />
                );
              })}
            </View>
            <AppText>{t('onboarding.presets.footnote')}</AppText>
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}
