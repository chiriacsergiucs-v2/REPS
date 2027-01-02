// The step editor of SCR-088 (web: food/ui/RecipeStepsEditor.tsx; F-114): the steps of one recipe, added, removed,
// reordered and saved as one list, whose order is the stored order. A retry of an unchanged list sends the held operation
// id and writes once (ADR-010). Unsaved changes are asked about on leaving.
import { t } from '@reps/i18n';
import { tPrep } from '@reps/i18n/food-prep';
import {
  foodPrep,
  MAX_STEPS,
  stepProblem,
  stepsInput,
  type PrepStep,
  type StepProblem,
  type StepRow,
} from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import {
  AppText,
  Button,
  Card,
  ErrorCaption,
  Surface,
  TextButton,
  TextField,
  useAnnounce,
  useTheme,
} from '@reps/ui-native';
import { useNavigation, usePreventRemove } from 'expo-router';
import { useRef, useState } from 'react';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { confirmDiscard } from '../confirm-discard.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { strengthRoutes } from '../routes.ts';
import { LoadingLine, NoteField, Row } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import type { Note } from './forms.ts';
import { NoteLine } from './NoteLine.tsx';
import { commandMessage } from './shared.ts';

export type RecipeStepsEditorProps = {
  recipeId: Uuid;
  /** The recipe's revision as it was read. */
  revision: number;
  /** Reads the revision again after a stale save, so a retry can be accepted; null when it cannot be read. */
  readRevision?: () => Promise<number | null>;
};

export function RecipeStepsEditor(props: RecipeStepsEditorProps) {
  const { accountId, online } = useJournalContext();
  if (accountId === null) return null;
  return <Editor key={[accountId, props.recipeId].join(':')} {...props} accountId={accountId} online={online} />;
}

type EditorProps = RecipeStepsEditorProps & { accountId: AccountId; online: boolean };

function Editor(props: EditorProps) {
  const { accountId, recipeId } = props;
  const [load, reload] = useLoad(() => foodPrep.listSteps({ accountId, recipeId }), {
    key: `${accountId}:${recipeId}`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  return (
    <Card title={tPrep('food.steps.title')}>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {load.status === 'ready' ? <StepsForm {...props} stored={load.value} /> : null}
    </Card>
  );
}

function StepsForm(props: EditorProps & { stored: PrepStep[] }) {
  const { accountId, recipeId, online, stored } = props;
  const theme = useTheme();
  const navigation = useNavigation();
  const [rows, setRows] = useState<StepRow[]>(() =>
    stored.map((step, index) => ({
      id: index,
      text: step.text,
      minutes: step.minutes === null ? '' : String(step.minutes),
    })),
  );
  const nextId = useRef(stored.length);
  const [saved, setSaved] = useState(() => ({ revision: props.revision, steps: JSON.stringify(stepsInput(rows)) }));
  const [problem, setProblem] = useState<StepProblem | null>(null);
  const [message, setMessage] = useState<Note | null>(null);
  const [busy, setBusy] = useState(false);
  const [moved, setMoved] = useState<string | null>(null);
  const moves = useRef(0);
  const inFlight = useRef(false);
  usePreventRemove(JSON.stringify(stepsInput(rows)) !== saved.steps, ({ data }) =>
    confirmDiscard(() => navigation.dispatch(data.action)),
  );
  useAnnounce(moved, { everywhere: true });
  const fail = (text: string) => setMessage({ tone: 'error', text });

  const change = (next: StepRow[]) => {
    setRows(next);
    setMoved(null);
    setProblem(null);
    setMessage(null);
  };
  const edit = (id: number, patch: Partial<StepRow>) =>
    change(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const move = (from: number, to: number) => {
    const next = [...rows];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
    const text = tPrep('food.steps.moved', { from: String(from + 1), to: String(to + 1), total: String(rows.length) });
    // Two moves can read the same; the trailing space on every other one makes the second be said too.
    moves.current += 1;
    setMoved(moves.current % 2 ? text : `${text}\u00a0`);
  };

  const save = async (): Promise<void> => {
    if (inFlight.current) return;
    const found = stepProblem(rows);
    if (found) return setProblem(found);
    if (!online) return fail(t('error.offlineWrite'));
    const input = { recipeId, baseRevision: saved.revision, steps: stepsInput(rows) };
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const done = await runWithPending(pendingKey(accountId, 'food_save_recipe_steps', recipeId), input, (operationId) =>
      foodPrep.saveSteps(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind !== 'stale_revision') return fail(t(commandMessage(done.error)));
      const revision = await props.readRevision?.();
      // The recipe could not be read again: the next save would be refused too, so that is what is said.
      if (revision === null) return fail(tPrep('food.steps.rereadFailed'));
      // The typed steps stay; only the base of the next save moves.
      if (revision !== undefined) setSaved((prev) => ({ ...prev, revision }));
      return fail(tPrep('food.steps.stale'));
    }
    setSaved({ revision: done.value.revision, steps: JSON.stringify(input.steps) });
    setMessage({ tone: 'ok', text: tPrep('food.steps.saved') });
  };

  const problemText = (row: StepRow, field: StepProblem['field']) =>
    problem?.row === row.id && problem.field === field ? { errorText: tPrep(`food.steps.${problem.code}`) } : {};

  return (
    <>
      {rows.length === 0 ? <AppText color="muted">{tPrep('food.steps.empty')}</AppText> : null}
      {rows.map((row, index) => {
        const n = String(index + 1);
        return (
          <Surface key={row.id} style={{ padding: theme.spacing.space6, gap: theme.spacing.space2 }}>
            <NoteField
              label={tPrep('food.steps.text', { n })}
              value={row.text}
              editable={!busy}
              minLines={3}
              onChangeText={(text) => edit(row.id, { text })}
              {...problemText(row, 'text')}
            />
            <TextField
              label={tPrep('food.steps.minutes')}
              accessibilityLabel={tPrep('food.steps.minutesName', { n })}
              keyboardType="number-pad"
              editable={!busy}
              value={row.minutes}
              onChangeText={(minutes) => edit(row.id, { minutes })}
              {...problemText(row, 'minutes')}
            />
            <Row>
              <TextButton
                label={tPrep('food.steps.up')}
                accessibilityLabel={tPrep('food.steps.upName', { n })}
                disabled={busy || index === 0}
                onPress={() => move(index, index - 1)}
              />
              <TextButton
                label={tPrep('food.steps.down')}
                accessibilityLabel={tPrep('food.steps.downName', { n })}
                disabled={busy || index === rows.length - 1}
                onPress={() => move(index, index + 1)}
              />
              <TextButton
                label={tPrep('food.steps.remove')}
                accessibilityLabel={tPrep('food.steps.removeName', { n })}
                tone="danger"
                disabled={busy}
                onPress={() => change(rows.filter((other) => other.id !== row.id))}
              />
            </Row>
          </Surface>
        );
      })}
      {problem ? <ErrorCaption text={tPrep(`food.steps.${problem.code}`)} /> : null}
      <NoteLine note={message} />
      <Button
        variant="secondary"
        label={tPrep('food.steps.add')}
        disabled={busy}
        onPress={() =>
          rows.length >= MAX_STEPS
            ? fail(tPrep('food.steps.tooMany'))
            : change([...rows, { id: nextId.current++, text: '', minutes: '' }])
        }
      />
      <Button variant="secondary" label={tPrep('food.steps.save')} disabled={busy} onPress={() => void save()} />
    </>
  );
}
