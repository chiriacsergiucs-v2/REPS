// SCR-126 Trainer plans (Task 1021, F-011): the trainer's plans and the builder (name, note, exercises with sets, reps and
// an optional load). Saving an edited plan makes a new version; what was assigned keeps the version it had. The
// database decides who reads and writes (ADR-009). No client data is read here. All text through t() and tS4 (QG-07).
import { useCallback, useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import {
  checkPlanDraft,
  EMPTY_PLAN_EXERCISE,
  PLAN_EXERCISES_MAX,
  planDraft,
  type CoachingPlan,
  type CoachingPlans,
  type PlanDraft,
  type PlanExerciseDraft,
  type PlanProblem,
} from '@reps/domain-coaching';
import { formatDateTime, t } from '@reps/i18n';
import { tS4, type ScreensS4Key } from '@reps/i18n/screens-s4';
import type { AccountId, Uuid } from '@reps/shared/ids';
import {
  Button,
  CommandMessage,
  ConfirmDialog,
  EmptyState,
  focusFirstInvalid,
  LoadingState,
  NumberField,
  ReadError,
  readFailureText,
  ScreenTitle,
  TextField,
  useDiscardGuard,
  useFocusAfterRemoval,
  useFocusWhenLost,
  useLoad,
  HeroImage,
  Icon,
} from '../../../ui-kit/index.ts';
import { usePlanCommand } from './plan-run.ts';
import './coaching.css';
import '../../../ui-kit/screens/b12.css';

export interface PlansScreenProps {
  data: CoachingPlans;
  accountId: AccountId;
  assignHref(planId: Uuid): string;
  /** What a build with starter links adds (F-066): a note above the list and each plan's link controls. */
  share?: { notice: ReactNode; of(plan: CoachingPlan): ReactNode };
}

const EMPTY: PlanDraft = { name: '', note: '', exercises: [EMPTY_PLAN_EXERCISE] };

export function PlansScreen({ data, accountId, assignHref, share }: PlansScreenProps): ReactElement {
  const read = useCallback(() => data.listPlans({ trainerId: accountId }), [data, accountId]);
  const [plans, reload] = useLoad(read);
  // The plan being edited; 'new' for a create; null while the form is closed.
  const [editing, setEditing] = useState<CoachingPlan | 'new' | null>(null);
  const [removing, setRemoving] = useState<CoachingPlan | null>(null);
  // The open form has typed changes; `switching` is the row asked for meanwhile.
  const [dirty, setDirty] = useState(false);
  const [switching, setSwitching] = useState<CoachingPlan | null>(null);
  const command = usePlanCommand(accountId);
  // A closed form or a deleted row takes the focused control with it.
  const newButton = useRef<HTMLButtonElement>(null);
  const watchRemoval = useFocusAfterRemoval();
  useFocusWhenLost(editing === null, () => newButton.current);

  /** Another row's form replaces the open one: typed input is dropped only on a yes. */
  const openAsking = (next: CoachingPlan): void => {
    // The open row again keeps its form: a reread row must not give typed text a newer revision unseen.
    if (editing !== null && editing !== 'new' && editing.id === next.id) return;
    if (editing !== null && dirty) return setSwitching(next);
    command.setMessage(null);
    setEditing(next);
  };

  const remove = async (): Promise<void> => {
    const plan = removing;
    if (!plan) return;
    setRemoving(null);
    watchRemoval(
      document.querySelector(`[data-row="${plan.id}"]`),
      () => newButton.current ?? document.querySelector<HTMLElement>('.screen__title'),
    );
    const done = await command.run(
      'coaching_delete_plan',
      plan.id,
      { planId: plan.id },
      (operationId) => data.deletePlan({ planId: plan.id }, { operationId, accountId }),
      tS4('plans.deleted'),
      reload,
    );
    if (!done) return;
    // The form of the deleted plan closes with it: saving it could only answer "gone".
    setEditing((open) => (open !== null && open !== 'new' && open.id === plan.id ? null : open));
    reload();
  };

  return (
    <div className="screen coaching">
      <div className="screen-header plans-head">
        <HeroImage art="planuri-de-antrenament" variant="thumb" />
        <div className="screen-header__text">
          <ScreenTitle>{tS4('plans.title')}</ScreenTitle>
        </div>
      </div>
      {plans.status === 'loading' ? <LoadingState rows={3} /> : null}
      {plans.status === 'error' ? <ReadError text={readFailureText(plans.error)} onRetry={reload} /> : null}
      {plans.status === 'ready' && plans.value.length === 0 ? <EmptyState text={tS4('plans.empty')} /> : null}
      {plans.status === 'ready' && plans.value.length > 0 ? (
        <>
          {share?.notice}
          <ul className="clients__list coaching__cards">
            {plans.value.map((plan) => (
              <li key={plan.id} data-row={plan.id} className="card coaching__composer">
                <div className="plan-card__head">
                  <div className="coaching__composer">
                    {plan.updatedAt ? (
                      <p className="coaching__meta">
                        {tS4('plans.updated', { datetime: formatDateTime(plan.updatedAt) })}
                      </p>
                    ) : null}
                    <h2 className="clients__name">{plan.name}</h2>
                    <p className="coaching__meta">
                      {tS4('plans.summary', {
                        count: String(plan.content.exercises.length),
                        version: String(plan.version),
                      })}
                    </p>
                  </div>
                  <span className="row__icon">
                    <Icon name="list" />
                  </span>
                </div>
                <div className="coaching__actions">
                  <a
                    className="btn btn--secondary plan-card__assign"
                    href={assignHref(plan.id)}
                    aria-label={tS4('plans.assignAccessible', { plan: plan.name })}
                  >
                    <Icon name="person" />
                    {tS4('plans.assign')}
                  </a>
                  <Button
                    variant="secondary"
                    icon="pencil"
                    accessibleName={tS4('plans.editAccessible', { plan: plan.name })}
                    onPress={() => {
                      openAsking(plan);
                    }}
                  >
                    {tS4('plans.edit')}
                  </Button>
                  <Button
                    variant="danger"
                    icon="trash"
                    accessibleName={tS4('plans.deleteAccessible', { plan: plan.name })}
                    onPress={() => setRemoving(plan)}
                  >
                    {tS4('plans.delete')}
                  </Button>
                </div>
                {share?.of(plan)}
              </li>
            ))}
          </ul>
        </>
      ) : null}
      <CommandMessage message={command.message} />
      {editing === null ? (
        <Button
          variant="primary"
          icon="plus"
          buttonRef={newButton}
          onPress={() => {
            command.setMessage(null);
            setEditing('new');
          }}
        >
          {tS4('plans.new')}
        </Button>
      ) : (
        <PlanForm
          key={editing === 'new' ? 'new' : editing.id}
          plan={editing === 'new' ? null : editing}
          data={data}
          accountId={accountId}
          onClose={() => setEditing(null)}
          onDirty={setDirty}
          onOutdated={reload}
          onSaved={() => {
            setEditing(null);
            command.setMessage({ tone: 'ok', text: tS4('plans.saved') });
            reload();
          }}
        />
      )}
      <ConfirmDialog
        open={switching !== null}
        title={t('dialog.discard.title')}
        confirmLabel={t('dialog.discard.confirm')}
        cancelLabel={t('dialog.discard.keep')}
        tone="danger"
        onConfirm={() => {
          command.setMessage(null);
          setEditing(switching);
          setSwitching(null);
        }}
        onCancel={() => setSwitching(null)}
      />
      <ConfirmDialog
        open={removing !== null}
        title={tS4('plans.deleteTitle')}
        body={tS4('plans.deleteBody')}
        confirmLabel={tS4('plans.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => void remove()}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}

const ERROR_KEY: Record<PlanProblem['field'], ScreensS4Key> = {
  name: 'plans.error.name',
  note: 'plans.error.note',
  exercises: 'plans.error.exercises',
  sets: 'plans.error.sets',
  reps: 'plans.error.reps',
  loadKg: 'plans.error.load',
};

type FormProps = {
  plan: CoachingPlan | null;
  data: CoachingPlans;
  accountId: AccountId;
  onClose(): void;
  onSaved(): void;
  onDirty(dirty: boolean): void;
  onOutdated(): void;
};

function PlanForm({ plan, data, accountId, onClose, onSaved, onDirty, onOutdated }: FormProps): ReactElement {
  const [initial] = useState<PlanDraft>(() => (plan ? planDraft(plan) : EMPTY));
  const [draft, setDraft] = useState(initial);
  const [problems, setProblems] = useState<PlanProblem[]>([]);
  const command = usePlanCommand(accountId);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => focusFirstInvalid(form.current), [problems]);
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  const changed = JSON.stringify(draft) !== JSON.stringify(initial);
  const discard = useDiscardGuard(changed);
  useEffect(() => onDirty(changed), [changed, onDirty]);
  // "Scoate exercițiul" (and "Adaugă" at the limit) can remove itself: the row now in that place takes the focus.
  const removedAt = useRef(PLAN_EXERCISES_MAX);
  useFocusWhenLost(draft.exercises.length, () => {
    const rows = form.current?.querySelectorAll('fieldset');
    return rows?.[Math.min(removedAt.current, draft.exercises.length - 1)]?.querySelector('input');
  });

  const error = (field: PlanProblem['field'], index?: number): { error?: string } => {
    const found = problems.find((p) => p.field === field && p.index === index);
    if (!found) return {};
    return { error: tS4(field === 'exercises' && index !== undefined ? 'plans.error.exercise' : ERROR_KEY[field]) };
  };
  const row = (index: number, next: Partial<PlanExerciseDraft>): void =>
    setDraft((d) => ({ ...d, exercises: d.exercises.map((e, i) => (i === index ? { ...e, ...next } : e)) }));

  const submit = async (): Promise<void> => {
    const checked = checkPlanDraft(draft);
    if (!checked.ok) {
      setProblems(checked.error);
      command.setMessage({ tone: 'error', text: tS4('plans.invalid') });
      return;
    }
    setProblems([]);
    const input = { ...(plan ? { planId: plan.id, baseRevision: plan.revision } : {}), ...checked.value };
    const done = await command.run(
      'coaching_save_plan',
      plan?.id ?? 'new',
      input,
      (operationId) => data.savePlan(input, { operationId, accountId }),
      tS4('plans.saved'),
      onOutdated,
    );
    if (done) onSaved();
  };

  return (
    <section className="card coaching__composer plan-form" aria-labelledby="plan-form">
      <h2 ref={heading} id="plan-form" tabIndex={-1}>
        {tS4(plan ? 'plans.formEdit' : 'plans.formNew')}
      </h2>
      {plan ? <p className="coaching__hint">{tS4('plans.versionHint')}</p> : null}
      <form
        ref={form}
        noValidate
        className="coaching__composer"
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
      >
        <TextField
          label={tS4('plans.name')}
          value={draft.name}
          onChange={(name) => setDraft((d) => ({ ...d, name }))}
          {...error('name')}
        />
        {draft.exercises.map((exercise, index) => {
          const n = String(index + 1);
          const title = tS4('plans.exercise', { n });
          return (
            // Rows have no id of their own; they are added at the end and removed by position.
            <fieldset key={index} className="coaching__composer">
              <legend>{title}</legend>
              <TextField
                label={tS4('plans.exerciseName')}
                value={exercise.name}
                onChange={(name) => row(index, { name })}
                {...error('exercises', index)}
              />
              <div className="plan-form__pair">
                <NumberField
                  label={tS4('plans.sets')}
                  integer
                  value={exercise.sets}
                  onChange={(sets) => row(index, { sets })}
                  {...error('sets', index)}
                />
                <NumberField
                  label={tS4('plans.reps')}
                  integer
                  value={exercise.reps}
                  onChange={(reps) => row(index, { reps })}
                  {...error('reps', index)}
                />
              </div>
              <NumberField
                label={tS4('plans.load')}
                value={exercise.loadKg}
                onChange={(loadKg) => row(index, { loadKg })}
                {...error('loadKg', index)}
              />
              {draft.exercises.length > 1 ? (
                <Button
                  variant="danger"
                  icon="close"
                  onPress={() => {
                    setProblems([]);
                    removedAt.current = index;
                    setDraft((d) => ({ ...d, exercises: d.exercises.filter((_, i) => i !== index) }));
                  }}
                >
                  {tS4('plans.removeExercise', { n })}
                </Button>
              ) : null}
            </fieldset>
          );
        })}
        {draft.exercises.length < PLAN_EXERCISES_MAX ? (
          <Button
            variant="secondary"
            icon="plus"
            onPress={() => {
              removedAt.current = PLAN_EXERCISES_MAX;
              setDraft((d) => ({ ...d, exercises: [...d.exercises, EMPTY_PLAN_EXERCISE] }));
            }}
          >
            {tS4('plans.addExercise')}
          </Button>
        ) : null}
        <TextField
          label={tS4('plans.note')}
          multiline
          value={draft.note}
          onChange={(note) => setDraft((d) => ({ ...d, note }))}
          {...error('note')}
        />
        <CommandMessage message={command.message} />
        <Button variant="primary" type="submit" icon="check" busy={command.busy}>
          {tS4('plans.save')}
        </Button>
        <Button variant="secondary" onPress={onClose}>
          {tS4('plans.cancel')}
        </Button>
      </form>
      {discard}
    </section>
  );
}
