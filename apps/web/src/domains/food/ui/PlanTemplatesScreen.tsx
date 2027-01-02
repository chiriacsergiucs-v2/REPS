// Meal plan templates (F-144, Task 452; RT-135): a template and a week are chosen, `food_apply_plan_template` makes a
// draft, and the draft is shown here and activated (C-FO-82): the weekly plan screen shows only the current week. A week
// that has a plan is replaced only after a question. One command at a time, with a held operation id (ADR-010).
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { formatCivilDate, t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import { tPlanTemplates } from '@reps/i18n/plan-templates';
import {
  hasPlanFoods,
  planWeekLines,
  templateDetail,
  templateFailure,
  templateOrder,
  templateTarget,
} from '@reps/app-core/plan';
import { pendingKey, runWithPending } from '@reps/backend';
import {
  weekStartOf,
  type FoodGoal,
  type FoodPlanTemplates,
  type MealPlan,
  type PlanTemplate,
} from '@reps/domain-food';
import { addDays, type CivilDate } from '@reps/shared/time';
import {
  afterDialogClosed,
  BackControl,
  Button,
  ChoiceGroup,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  readFailureText,
  ReadError,
  useDiscardGuard,
  useDocumentTitle,
  useLoad,
} from '../../../ui-kit/index.ts';
import { usePlanWeeks, type PlanAdapters, type PlanData } from './plan-week.ts';
import { baseCommandMessage, energyText, WEEKDAY_KEY, type FoodContext } from './shared.ts';
import './food.css';

export interface PlanTemplatesScreenProps extends FoodContext, PlanAdapters {
  templates: FoodPlanTemplates;
  /** SCR-082, the parent. */
  planPath: string;
}

type ApplyInput = Parameters<FoodPlanTemplates['applyPlanTemplate']>[0];

export function PlanTemplatesScreen(props: PlanTemplatesScreenProps): ReactElement {
  const { accountId, today, nav, planPath, data, templates } = props;
  const weeks = usePlanWeeks(props, accountId);
  const readTemplates = useCallback(() => templates.listPlanTemplates(), [templates]);
  const [listed, reloadTemplates] = useLoad<PlanTemplate[], { readonly kind: string }>(readTemplates);
  const readGoals = useCallback(() => data.getGoals(), [data]);
  const [goals, reloadGoals] = useLoad<FoodGoal[], { readonly kind: string }>(readGoals);
  useDocumentTitle(tPlanTemplates('planTemplates.title'));

  return (
    <div className="screen food">
      <BackControl label={t('action.back')} onPress={() => nav.back(planPath)} />
      <h1 tabIndex={-1} className="screen__title">
        {tPlanTemplates('planTemplates.title')}
      </h1>
      <p>{tPlanTemplates('planTemplates.intro')}</p>
      {weeks.load.status === 'loading' || listed.status === 'loading' || goals.status === 'loading' ? (
        <LoadingState rows={5} />
      ) : null}
      {weeks.load.status === 'error' ? (
        <ReadError text={readFailureText(weeks.load.error)} onRetry={weeks.reload} />
      ) : null}
      {listed.status === 'error' ? <ReadError text={readFailureText(listed.error)} onRetry={reloadTemplates} /> : null}
      {goals.status === 'error' ? <ReadError text={readFailureText(goals.error)} onRetry={reloadGoals} /> : null}
      {listed.status === 'ready' && listed.value.length === 0 ? (
        <EmptyState text={tPlanTemplates('planTemplates.empty')} />
      ) : null}
      {weeks.load.status === 'ready' &&
      listed.status === 'ready' &&
      listed.value.length > 0 &&
      goals.status === 'ready' ? (
        <TemplateForm
          {...props}
          loaded={weeks.load.value}
          weeks={weeks}
          list={listed.value}
          reloadTemplates={reloadTemplates}
          targetKcal={templateTarget(goals.value, today)}
        />
      ) : null}
    </div>
  );
}

function TemplateForm(
  props: PlanTemplatesScreenProps & {
    loaded: PlanData;
    weeks: ReturnType<typeof usePlanWeeks>;
    list: PlanTemplate[];
    reloadTemplates(): void;
    targetKcal: ReturnType<typeof templateTarget>;
  },
): ReactElement {
  const { accountId, today, zone, online, nav, plans, templates, planPath, loaded, weeks, list, targetKcal } = props;
  const [templateId, setTemplateId] = useState<string | null>(null);
  const [week, setWeek] = useState<'this' | 'next'>('this');
  const weekStart = week === 'this' ? weekStartOf(today) : addDays(weekStartOf(today), 7);
  const [draft, setDraft] = useState<MealPlan | null>(null);
  // The sent input, kept until its answer is definitive: it goes again as it was.
  const [held, setHeld] = useState<ApplyInput | null>(null);
  const [asking, setAsking] = useState<ApplyInput | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const guard = useDiscardGuard(held !== null);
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

  const heading = useRef<HTMLHeadingElement>(null);
  const draftId = draft?.id;
  const ready = shown !== null && shownData !== null;
  useEffect(() => {
    if (ready) heading.current?.focus();
  }, [draftId, ready]);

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
      (operationId) => templates.applyPlanTemplate(input, { operationId, accountId }),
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
    if (!templateId) return setError(tPlanTemplates('planTemplates.needTemplate'));
    const existing = weeks.planOf(loaded, weekStart);
    if (existing?.source === 'trainer') return setError(tPlanTemplates('planTemplates.trainer'));
    const input: ApplyInput = {
      templateId: templateId as PlanTemplate['id'],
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
      plans.activatePlan(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (done.ok) {
      weeks.adopt(done.value);
      // The button goes away with the draft, so the heading takes the focus.
      heading.current?.focus();
      return;
    }
    if (done.error.kind === 'stale_revision' && 'current' in done.error) {
      weeks.adopt(done.error.current);
      return setError(t('conflict.title'));
    }
    setError(t(baseCommandMessage(done.error) ?? 'error.generic'));
  };

  const askedDate = (start: string): string => formatCivilDate(start as CivilDate, 'dayMonth');

  return (
    <div className="food__edit">
      <div className="card food__edit">
        <ChoiceGroup
          legend={tPlanTemplates('planTemplates.choose')}
          appearance="radios"
          value={templateId}
          disabled={busy || held !== null}
          options={list.map((template) => ({ value: template.id as string, label: template.name }))}
          onChange={(value) => choose(() => setTemplateId(value))}
        />
        {chosen ? (
          <p role="status">{[templateDetail(chosen), templateOrder(chosen)].filter(Boolean).join('. ')}</p>
        ) : null}
        <ChoiceGroup
          legend={tPlan('food.plan.generate.week')}
          value={week}
          disabled={busy || held !== null}
          options={[
            { value: 'this', label: tPlan('food.plan.generate.thisWeek') },
            { value: 'next', label: tPlan('food.plan.generate.nextWeek') },
          ]}
          onChange={(value) => choose(() => setWeek(value))}
        />
      </div>
      <p>
        {targetKcal === undefined
          ? tPlanTemplates('planTemplates.unscaled')
          : tPlanTemplates('planTemplates.scaled', { energy: energyText(targetKcal, 'kcal') })}
      </p>
      <p role="alert" className="field__error">
        {error ?? ''}
      </p>
      {error && chosen && chosen.meals > loaded.slots.length ? (
        <a className="link link--standalone" href={nav.href(nav.day(today))}>
          {tPlanTemplates('planTemplates.slotsLink')}
        </a>
      ) : null}
      <Button variant={draft ? 'secondary' : 'primary'} busy={busy && !draft} locked={busy} onPress={submit}>
        {tPlanTemplates('planTemplates.submit')}
      </Button>

      {shown && !ready && unread === null ? <LoadingState rows={3} /> : null}
      {shown && !ready && unread !== null ? (
        <ReadError text={readFailureText(unread)} onRetry={() => void readFoods()} />
      ) : null}
      {shown && shownData ? (
        <section className="food__edit" aria-labelledby="template-draft">
          <h2 id="template-draft" ref={heading} tabIndex={-1}>
            {tPlanTemplates('planTemplates.draft', { date: askedDate(shown.weekStart) })}
          </h2>
          <ul className="food__list food__plan">
            {planWeekLines(shownData, shown).map((day) => (
              <li key={day.weekday}>
                <span className="food__plan-day">
                  {[t(WEEKDAY_KEY[day.weekday]), formatCivilDate(day.date, 'dayMonth')].join(', ')}
                </span>
                {day.meals.length === 0 ? <span className="food__meta">{tPlan('food.plan.dayEmpty')}</span> : null}
                <ul className="food__plan-meals">
                  {day.meals.map((meal) => (
                    <li key={meal.id}>
                      <span className="food__meta">{meal.text}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          {shown.status === 'draft' ? (
            <Button variant="primary" busy={busy} onPress={() => void activate(shown)}>
              {tPlan('food.plan.activate')}
            </Button>
          ) : null}
          <p role="status">{shown.status === 'active' ? tPlanTemplates('planTemplates.active') : ''}</p>
          {shown.weekStart === weekStartOf(today) ? (
            <a className="link link--standalone" href={nav.href(planPath)}>
              {tPlan('food.plan.generate.open')}
            </a>
          ) : null}
        </section>
      ) : null}

      <ConfirmDialog
        open={asking !== null}
        title={tPlanTemplates('planTemplates.replaceTitle', { date: asking ? askedDate(asking.weekStart) : '' })}
        body={tPlanTemplates('planTemplates.replaceBody')}
        confirmLabel={tPlanTemplates('planTemplates.replaceConfirm')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          const input = asking;
          setAsking(null);
          afterDialogClosed(() => {
            if (input) void send(input);
          });
        }}
        onCancel={() => setAsking(null)}
      />
      {guard}
    </div>
  );
}
