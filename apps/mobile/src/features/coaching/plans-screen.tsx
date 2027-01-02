// SCR-126 Trainer plans on the phone (web: coaching/ui/PlansScreen.tsx; Task 1021, F-011): the trainer's plans and the
// builder. Saving an edited plan makes a new version; what was assigned keeps the version it had. The database decides
// who reads and writes (ADR-009). No client data is read here.
import {
  checkPlanDraft,
  coachingPlans,
  EMPTY_PLAN_EXERCISE,
  PLAN_EXERCISES_MAX,
  planDraft,
  starterLinks,
  type CoachingPlan,
  type PlanDraft,
  type PlanExerciseDraft,
  type PlanProblem,
} from '@reps/domain-coaching';
import { formatDateTime, t } from '@reps/i18n';
import { tS4, type ScreensS4Key } from '@reps/i18n/screens-s4';
import { tStarterRoutine } from '@reps/i18n/starter-routine';
import type { AccountId } from '@reps/shared/ids';
import {
  AppText,
  BackControl,
  Button,
  Card,
  ConfirmDialog,
  HeroImage,
  Icon,
  Screen,
  StatusBanner,
  TextField,
  useTheme,
} from '@reps/ui-native';
import { router, usePreventRemove } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { confirmDiscard } from '../confirm-discard.ts';
import { FEATURE_F_018, FEATURE_F_066 } from '../feature-constants.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { planAssignHref } from '../routes.ts';
import { LoadingLine, useAccountGuard } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { usePlanCommand } from './plan-run.ts';
import { StarterLinkControls } from './starter-link-controls.tsx';

const STARTER_LINKS = FEATURE_F_066 && FEATURE_F_018;

const EMPTY: PlanDraft = { name: '', note: '', exercises: [EMPTY_PLAN_EXERCISE] };

export function PlansScreen() {
  const guard = useAccountGuard();
  if ('redirect' in guard) return guard.redirect;
  return <Plans accountId={guard.accountId} />;
}

function Plans({ accountId }: { accountId: AccountId }) {
  const read = useCallback(() => coachingPlans.listPlans({ trainerId: accountId }), [accountId]);
  const [plans, reload] = useLoad(read);
  const [links, reloadLinks] = useLoad(() => starterLinks.listStarterLinks({ trainerId: accountId }), {
    key: STARTER_LINKS ? accountId : null,
  });
  // The plan being edited; 'new' for a create; null while the form is closed.
  const [editing, setEditing] = useState<CoachingPlan | 'new' | null>(null);
  const [removing, setRemoving] = useState<CoachingPlan | null>(null);
  const [dirty, setDirty] = useState(false);
  const command = usePlanCommand(accountId);
  const theme = useTheme();

  /** Typed input is dropped only on a yes. */
  const leaving = (next: () => void): void => {
    if (editing !== null && dirty) confirmDiscard(next);
    else next();
  };
  usePreventRemove(editing !== null && dirty, () =>
    confirmDiscard(() => {
      setDirty(false);
      setEditing(null);
    }),
  );

  const open = (next: CoachingPlan | 'new'): void => {
    if (editing !== null && editing !== 'new' && next !== 'new' && editing.id === next.id) return;
    leaving(() => {
      command.setMessage(null);
      setDirty(false);
      setEditing(next);
    });
  };

  const remove = async (): Promise<void> => {
    const plan = removing;
    if (!plan) return;
    setRemoving(null);
    const done = await command.run(
      'coaching_delete_plan',
      plan.id,
      { planId: plan.id },
      (operationId) => coachingPlans.deletePlan({ planId: plan.id }, { operationId, accountId }),
      tS4('plans.deleted'),
      reload,
    );
    if (!done) return;
    setEditing((held) => (held !== null && held !== 'new' && held.id === plan.id ? null : held));
    reload();
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space4 }}>
        <HeroImage art="planuri-de-antrenament" variant="thumb" />
        <View style={{ flex: 1 }}>
          <AppText accessibilityRole="header" variant="title">
            {tS4('plans.title')}
          </AppText>
        </View>
      </View>
      {plans.status === 'loading' ? <LoadingLine /> : null}
      {plans.status === 'error' ? <RetryBlock error={plans.error} onRetry={reload} /> : null}
      {plans.status === 'ready' && plans.value.length === 0 ? <AppText>{tS4('plans.empty')}</AppText> : null}
      {links.status === 'error' ? <RetryBlock error={links.error} onRetry={reloadLinks} /> : null}
      {STARTER_LINKS && plans.status === 'ready' && plans.value.length > 0 ? (
        <AppText variant="caption" color="muted">
          {tStarterRoutine('starter.link.shows')}
        </AppText>
      ) : null}
      {plans.status === 'ready'
        ? plans.value.map((plan) => (
            <Card key={plan.id}>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.space2 }}>
                <View style={{ flex: 1, gap: theme.spacing.space1 }}>
                  {plan.updatedAt ? (
                    <AppText variant="caption" color="muted">
                      {tS4('plans.updated', { datetime: formatDateTime(plan.updatedAt) })}
                    </AppText>
                  ) : null}
                  <AppText accessibilityRole="header" size={18}>
                    {plan.name}
                  </AppText>
                  <AppText variant="caption" color="muted">
                    {tS4('plans.summary', {
                      count: String(plan.content.exercises.length),
                      version: String(plan.version),
                    })}
                  </AppText>
                </View>
                <View
                  style={{
                    borderRadius: theme.radius.pill,
                    padding: theme.spacing.space2 + theme.spacing.space1,
                    backgroundColor: `${theme.colors.brand}1a`,
                  }}
                >
                  <Icon name="list" color={theme.colors.brand} />
                </View>
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
                <Button
                  variant="secondary"
                  icon="person"
                  label={tS4('plans.assign')}
                  accessibilityLabel={tS4('plans.assignAccessible', { plan: plan.name })}
                  onPress={() => router.push(planAssignHref(plan.id))}
                />
                <Button
                  variant="secondary"
                  icon="pencil"
                  label={tS4('plans.edit')}
                  accessibilityLabel={tS4('plans.editAccessible', { plan: plan.name })}
                  onPress={() => open(plan)}
                />
                <Button
                  variant="dangerSoft"
                  icon="trash"
                  label={tS4('plans.delete')}
                  accessibilityLabel={tS4('plans.deleteAccessible', { plan: plan.name })}
                  onPress={() => setRemoving(plan)}
                />
              </View>
              {links.status === 'ready' ? (
                <StarterLinkControls
                  plan={plan}
                  token={links.value.find((link) => link.planId === plan.id)?.token}
                  accountId={accountId}
                  onChanged={reloadLinks}
                />
              ) : null}
            </Card>
          ))
        : null}
      {command.message ? <StatusBanner tone={command.message.tone} message={command.message.text} /> : null}
      {editing === null ? (
        <Button icon="plus" label={tS4('plans.new')} onPress={() => open('new')} />
      ) : (
        <PlanForm
          key={editing === 'new' ? 'new' : editing.id}
          plan={editing === 'new' ? null : editing}
          accountId={accountId}
          onClose={() =>
            leaving(() => {
              setDirty(false);
              setEditing(null);
            })
          }
          onDirty={setDirty}
          onOutdated={reload}
          onSaved={() => {
            setDirty(false);
            setEditing(null);
            command.setMessage({ tone: 'info', text: tS4('plans.saved') });
            reload();
          }}
        />
      )}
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
    </Screen>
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
  accountId: AccountId;
  onClose(): void;
  onSaved(): void;
  onDirty(dirty: boolean): void;
  onOutdated(): void;
};

function PlanForm({ plan, accountId, onClose, onSaved, onDirty, onOutdated }: FormProps) {
  const [initial] = useState<PlanDraft>(() => (plan ? planDraft(plan) : EMPTY));
  const [draft, setDraft] = useState(initial);
  const [problems, setProblems] = useState<PlanProblem[]>([]);
  const command = usePlanCommand(accountId);
  const theme = useTheme();

  /** Every change goes through here, so the screen knows there is something to lose. */
  const change = (next: PlanDraft): void => {
    setDraft(next);
    onDirty(JSON.stringify(next) !== JSON.stringify(initial));
  };
  const row = (index: number, next: Partial<PlanExerciseDraft>): void =>
    change({ ...draft, exercises: draft.exercises.map((e, i) => (i === index ? { ...e, ...next } : e)) });
  const error = (field: PlanProblem['field'], index?: number): { errorText?: string } => {
    const found = problems.find((p) => p.field === field && p.index === index);
    if (!found) return {};
    return {
      errorText: tS4(field === 'exercises' && index !== undefined ? 'plans.error.exercise' : ERROR_KEY[field]),
    };
  };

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
      (operationId) => coachingPlans.savePlan(input, { operationId, accountId }),
      tS4('plans.saved'),
      onOutdated,
    );
    if (done) onSaved();
  };

  return (
    <Card>
      <AppText accessibilityRole="header">{tS4(plan ? 'plans.formEdit' : 'plans.formNew')}</AppText>
      {plan ? (
        <AppText variant="caption" color="muted">
          {tS4('plans.versionHint')}
        </AppText>
      ) : null}
      <TextField
        label={tS4('plans.name')}
        value={draft.name}
        onChangeText={(name) => change({ ...draft, name })}
        {...error('name')}
      />
      {draft.exercises.map((exercise, index) => {
        const n = String(index + 1);
        return (
          // Rows have no id of their own; they are added at the end and removed by position.
          <View
            key={index}
            style={{
              gap: theme.spacing.space2,
              padding: theme.spacing.space4,
              borderRadius: theme.radius.lg,
              backgroundColor: `${theme.colors.muted}14`,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: theme.spacing.space2,
              }}
            >
              <AppText accessibilityRole="header" color="focus">
                {tS4('plans.exercise', { n })}
              </AppText>
              {draft.exercises.length > 1 ? (
                <Button
                  variant="dangerSoft"
                  icon="close"
                  label={tS4('plans.removeExercise', { n })}
                  onPress={() => {
                    setProblems([]);
                    change({ ...draft, exercises: draft.exercises.filter((_, i) => i !== index) });
                  }}
                />
              ) : null}
            </View>
            <TextField
              label={tS4('plans.exerciseName')}
              value={exercise.name}
              onChangeText={(name) => row(index, { name })}
              {...error('exercises', index)}
            />
            <View style={{ flexDirection: 'row', gap: theme.spacing.space2 }}>
              <View style={{ flex: 1 }}>
                <TextField
                  label={tS4('plans.sets')}
                  keyboardType="number-pad"
                  value={exercise.sets}
                  onChangeText={(sets) => row(index, { sets })}
                  {...error('sets', index)}
                />
              </View>
              <View style={{ flex: 1 }}>
                <TextField
                  label={tS4('plans.reps')}
                  keyboardType="number-pad"
                  value={exercise.reps}
                  onChangeText={(reps) => row(index, { reps })}
                  {...error('reps', index)}
                />
              </View>
            </View>
            <TextField
              label={tS4('plans.load')}
              keyboardType="decimal-pad"
              value={exercise.loadKg}
              onChangeText={(loadKg) => row(index, { loadKg })}
              {...error('loadKg', index)}
            />
          </View>
        );
      })}
      {draft.exercises.length < PLAN_EXERCISES_MAX ? (
        <Button
          variant="secondary"
          icon="plus"
          label={tS4('plans.addExercise')}
          onPress={() => change({ ...draft, exercises: [...draft.exercises, EMPTY_PLAN_EXERCISE] })}
        />
      ) : null}
      <TextField
        label={tS4('plans.note')}
        multiline
        value={draft.note}
        onChangeText={(note) => change({ ...draft, note })}
        {...error('note')}
      />
      {command.message ? <StatusBanner tone={command.message.tone} message={command.message.text} /> : null}
      <Button icon="check" label={tS4('plans.save')} disabled={command.busy} onPress={() => void submit()} />
      <Button variant="secondary" label={tS4('plans.cancel')} onPress={onClose} />
    </Card>
  );
}
