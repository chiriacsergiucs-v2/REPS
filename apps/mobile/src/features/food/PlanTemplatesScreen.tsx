// Meal plan templates (F-144, Task 452; web: food/ui/PlanTemplatesScreen.tsx, the specification): a template and a week
// are chosen, a draft is made, shown here and activated. A week that has a plan is replaced only after a question. One
// command at a time, with a held operation id (ADR-010).
import {
  hasPlanFoods,
  planWeekLines,
  templateDetail,
  templateFailure,
  templateOrder,
  templateTarget,
  type PlanData,
} from '@reps/app-core/plan';
import { formatCivilDate, t } from '@reps/i18n';
import { baseCommandMessage } from '@reps/i18n/food-keys';
import { tPlan } from '@reps/i18n/food-plan';
import { tPlanTemplates } from '@reps/i18n/plan-templates';
import {
  foodData,
  foodPlans,
  foodPlanTemplates,
  weekStartOf,
  type MealPlan,
  type PlanTemplate,
} from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { addDays, type CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  ChoiceGroup,
  ConfirmDialog,
  Screen,
  ScreenScrollRef,
  StatusBanner,
  TextButton,
  useFormFocus,
  useReduceMotion,
  useScreenPadding,
} from '@reps/ui-native';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { View, type ScrollView } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useJournalContext } from '../journal-context.ts';
import { readFailureText } from '../read-failure.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { foodRoutes, strengthRoutes } from '../routes.ts';
import { LoadingLine, Section } from '../ui.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { useLoad } from '../useLoad.ts';
import { energyText, WEEKDAY_KEY } from './shared.ts';
import { usePlanWeeks } from './use-plan-weeks.ts';

type ApplyInput = Parameters<typeof foodPlanTemplates.applyPlanTemplate>[0];

export function PlanTemplatesScreen() {
  const { accountId, today } = useJournalContext();
  const weeks = usePlanWeeks(accountId);
  const readTemplates = useCallback(() => foodPlanTemplates.listPlanTemplates(), []);
  const [listed, reloadTemplates] = useLoad(readTemplates, {
    key: accountId,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const readGoals = useCallback(() => foodData.getGoals(), []);
  const [goals, reloadGoals] = useLoad(readGoals, { key: accountId, onUnauthenticated: strengthRoutes.signIn });
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const reduceMotion = useReduceMotion();
  // The content scrolls under the status bar: what is scrolled to stops below it, as the first line does.
  const { paddingTop } = useScreenPadding();
  if (accountId === null) return null;

  return (
    <ScreenScrollRef.Provider value={scroll}>
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={foodRoutes.back} />
        <AppText variant="title" accessibilityRole="header">
          {tPlanTemplates('planTemplates.title')}
        </AppText>
        <AppText>{tPlanTemplates('planTemplates.intro')}</AppText>
        {weeks.load.status === 'loading' || listed.status === 'loading' || goals.status === 'loading' ? (
          <LoadingLine />
        ) : null}
        {weeks.load.status === 'error' ? (
          <RetryBlock text={readFailureText(weeks.load.error)} onRetry={weeks.reload} />
        ) : null}
        {listed.status === 'error' ? (
          <RetryBlock text={readFailureText(listed.error)} onRetry={reloadTemplates} />
        ) : null}
        {goals.status === 'error' ? <RetryBlock text={readFailureText(goals.error)} onRetry={reloadGoals} /> : null}
        {listed.status === 'ready' && listed.value.length === 0 ? (
          <AppText color="muted">{tPlanTemplates('planTemplates.empty')}</AppText>
        ) : null}
        {weeks.load.status === 'ready' &&
        listed.status === 'ready' &&
        listed.value.length > 0 &&
        goals.status === 'ready' ? (
          <TemplateForm
            accountId={accountId}
            loaded={weeks.load.value}
            weeks={weeks}
            list={listed.value}
            reloadTemplates={reloadTemplates}
            targetKcal={templateTarget(goals.value, today)}
            scrollTo={(y) => scroll.current?.scrollTo({ y: y - paddingTop, animated: !reduceMotion })}
          />
        ) : null}
      </Screen>
    </ScreenScrollRef.Provider>
  );
}

function TemplateForm(props: {
  accountId: AccountId;
  loaded: PlanData;
  weeks: ReturnType<typeof usePlanWeeks>;
  list: PlanTemplate[];
  reloadTemplates(): void;
  targetKcal: ReturnType<typeof templateTarget>;
  scrollTo(y: number): void;
}) {
  const { accountId, loaded, weeks, list, targetKcal } = props;
  const { today, zone, online } = useJournalContext();
  const [templateId, setTemplateId] = useState<PlanTemplate['id'] | null>(null);
  const [week, setWeek] = useState<'this' | 'next'>('this');
  const weekStart = week === 'this' ? weekStartOf(today) : addDays(weekStartOf(today), 7);
  const [draft, setDraft] = useState<MealPlan | null>(null);
  // The sent input, kept until its answer is definitive: it goes again as it was.
  const [held, setHeld] = useState<ApplyInput | null>(null);
  const [asking, setAsking] = useState<ApplyInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  useConfirmLeave(held !== null);
  const chosen = list.find((template) => template.id === templateId);
  const shown = draft ? (weeks.planOf(loaded, draft.weekStart) ?? draft) : null;
  // Applying a template may create foods that the first read lacks, so the draft waits for a second one.
  const [fresh, setFresh] = useState<PlanData | null>(null);
  const [unread, setUnread] = useState<{ readonly kind: string } | null>(null);
  const shownData = shown && hasPlanFoods(loaded, shown) ? loaded : fresh;
  const readFoods = async (): Promise<void> => {
    setUnread(null);
    const found = await weeks.read();
    if (found.ok) setFresh(found.value);
    else setUnread(found.error);
  };
  const { headingRef } = useFormFocus(shown && shownData ? shown.id : null);
  // The draft opens below the list of templates: each new one is scrolled into view once.
  const scrolledTo = useRef<MealPlan | null>(null);
  const draftLaidOut = (y: number): void => {
    if (scrolledTo.current === draft) return;
    scrolledTo.current = draft;
    props.scrollTo(y);
  };

  const choose = (change: () => void): void => {
    if (busy || held) return;
    change();
    setDraft(null);
    setError(null);
  };

  const send = async (input: ApplyInput): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setError(t('error.offlineWrite'));
    inFlight.current = true;
    setBusy(true);
    setError(null);
    setDraft(null);
    setFresh(null);
    const done = await runWithPending(
      pendingKey(accountId, 'food_apply_plan_template', input.weekStart),
      input,
      (operationId) => foodPlanTemplates.applyPlanTemplate(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    // Offline sent nothing, so what was held before stays; any definitive result drops it.
    const kind = done.ok ? null : done.error.kind;
    if (kind === 'unconfirmed') setHeld(input);
    else if (kind !== 'offline') setHeld(null);
    if (done.ok) {
      weeks.adopt(done.value);
      setDraft(done.value);
      if (!hasPlanFoods(loaded, done.value)) await readFoods();
      return;
    }
    if (done.error.kind === 'stale_revision' && 'current' in done.error) weeks.adopt(done.error.current);
    if (done.error.kind === 'not_found') props.reloadTemplates();
    setError(templateFailure(done.error, { meals: chosen?.meals ?? 0, slots: loaded.slots.length }));
  };

  const submit = (): void => {
    if (held) return void send(held);
    if (templateId === null) return setError(tPlanTemplates('planTemplates.needTemplate'));
    const existing = weeks.planOf(loaded, weekStart);
    if (existing?.source === 'trainer') return setError(tPlanTemplates('planTemplates.trainer'));
    const input: ApplyInput = {
      templateId,
      weekStart,
      entryZone: zone,
      ...(targetKcal === undefined ? {} : { targetKcal }),
      ...(existing ? { replaceRevision: existing.revision } : {}),
    };
    if (existing) return setAsking(input);
    void send(input);
  };

  const activate = async (plan: MealPlan): Promise<void> => {
    if (inFlight.current) return;
    if (!online) return setError(t('error.offlineWrite'));
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const input = { planId: plan.id, baseRevision: plan.revision };
    const done = await runWithPending(pendingKey(accountId, 'food_activate_plan', plan.id), input, (operationId) =>
      foodPlans.activatePlan(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (done.ok) {
      return weeks.adopt(done.value);
    }
    if (done.error.kind === 'stale_revision' && 'current' in done.error) {
      weeks.adopt(done.error.current);
      return setError(t('conflict.title'));
    }
    setError(t(baseCommandMessage(done.error) ?? 'error.generic'));
  };

  const dateText = (start: string): string => formatCivilDate(start as CivilDate, 'dayMonth');

  return (
    <>
      <ChoiceGroup<PlanTemplate['id']>
        legend={tPlanTemplates('planTemplates.choose')}
        value={templateId}
        layout="stack"
        disabled={busy || held !== null}
        options={list.map((template) => ({ value: template.id, label: template.name }))}
        onChange={(value) => choose(() => setTemplateId(value))}
      />
      {chosen ? (
        <AppText color="muted">{[templateDetail(chosen), templateOrder(chosen)].filter(Boolean).join('. ')}</AppText>
      ) : null}
      <ChoiceGroup
        legend={tPlan('food.plan.generate.week')}
        value={week}
        layout="segmented"
        disabled={busy || held !== null}
        options={[
          { value: 'this', label: tPlan('food.plan.generate.thisWeek') },
          { value: 'next', label: tPlan('food.plan.generate.nextWeek') },
        ]}
        onChange={(value) => choose(() => setWeek(value))}
      />
      <AppText>
        {targetKcal === undefined
          ? tPlanTemplates('planTemplates.unscaled')
          : tPlanTemplates('planTemplates.scaled', { energy: energyText(targetKcal, 'kcal') })}
      </AppText>
      {error ? <StatusBanner tone="error" message={error} /> : null}
      {error && chosen && chosen.meals > loaded.slots.length ? (
        <TextButton label={tPlanTemplates('planTemplates.slotsLink')} onPress={() => foodRoutes.day(today)} />
      ) : null}
      <Button
        variant={draft ? 'secondary' : 'primary'}
        label={tPlanTemplates('planTemplates.submit')}
        disabled={busy}
        onPress={submit}
      />

      {shown && !shownData && unread === null ? <LoadingLine /> : null}
      {shown && !shownData && unread !== null ? (
        <RetryBlock text={readFailureText(unread)} onRetry={() => void readFoods()} />
      ) : null}
      {shown && shownData ? (
        <View onLayout={(event) => draftLaidOut(event.nativeEvent.layout.y)}>
          <Section>
            <AppText ref={headingRef} accessibilityRole="header">
              {tPlanTemplates('planTemplates.draft', { date: dateText(shown.weekStart) })}
            </AppText>
            {planWeekLines(shownData, shown).map((day) => (
              <Section
                key={day.weekday}
                title={[t(WEEKDAY_KEY[day.weekday]), formatCivilDate(day.date, 'dayMonth')].join(', ')}
              >
                {day.meals.length === 0 ? <AppText color="muted">{tPlan('food.plan.dayEmpty')}</AppText> : null}
                {day.meals.map((meal) => (
                  <AppText key={meal.id}>{meal.text}</AppText>
                ))}
              </Section>
            ))}
            {shown.status === 'draft' ? (
              <Button label={tPlan('food.plan.activate')} disabled={busy} onPress={() => void activate(shown)} />
            ) : (
              <StatusBanner message={tPlanTemplates('planTemplates.active')} />
            )}
            {shown.weekStart === weekStartOf(today) ? (
              <TextButton label={tPlan('food.plan.generate.open')} onPress={foodRoutes.plan} />
            ) : null}
          </Section>
        </View>
      ) : null}

      <ConfirmDialog
        open={asking !== null}
        title={tPlanTemplates('planTemplates.replaceTitle', { date: asking ? dateText(asking.weekStart) : '' })}
        body={tPlanTemplates('planTemplates.replaceBody')}
        confirmLabel={tPlanTemplates('planTemplates.replaceConfirm')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          const input = asking;
          setAsking(null);
          if (input) void send(input);
        }}
        onCancel={() => setAsking(null)}
      />
    </>
  );
}
