// The step editor of SCR-088 (Task 179; F-114): the steps of one recipe, added, removed, reordered and saved as one
// list, whose order is the stored order. A retry of an unchanged list sends the held operation id and writes once
// (ADR-010). Unsaved changes are asked about on leaving. Not drawn: it uses the kit's fields and buttons.
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tPrep, type FoodPrepKey } from '@reps/i18n/food-prep';
import { pendingKey, runWithPending } from '@reps/backend';
import type { FoodPrep, PrepStep } from '@reps/domain-food';
import type { Uuid } from '@reps/shared/ids';
import {
  Button,
  Card,
  LoadingState,
  NumberField,
  readFailureText,
  ReadError,
  TextField,
  useDiscardGuard,
  useFocusAfterRemoval,
  useFocusRefusal,
  useLoad,
  useToast,
} from '../../../ui-kit/index.ts';
import { commandMessage, type FoodContext } from './shared.ts';
import './food.css';

export interface RecipeStepsEditorProps extends FoodContext {
  prep: Pick<FoodPrep, 'listSteps' | 'saveSteps'>;
  recipeId: Uuid;
  /** The recipe's revision as it was read. */
  revision: number;
  /** Reads the revision again after a stale save, so a retry can be accepted; null when it cannot be read. */
  readRevision?: () => Promise<number | null>;
}

export function RecipeStepsEditor(props: RecipeStepsEditorProps): ReactElement {
  const { prep, accountId, recipeId } = props;
  const read = useCallback(() => prep.listSteps({ accountId, recipeId }), [prep, accountId, recipeId]);
  const [load, reload] = useLoad<PrepStep[], { readonly kind: string }>(read);
  return (
    <Card title={tPrep('food.steps.title')}>
      {load.status === 'loading' ? <LoadingState rows={2} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {load.status === 'ready' ? <StepsForm {...props} stored={load.value} /> : null}
    </Card>
  );
}

type Row = { id: number; text: string; minutes: string };
type Problem = { row: number; field: 'text' | 'minutes'; key: FoodPrepKey };

function problemOf(rows: ReadonlyArray<Row>): Problem | null {
  for (const row of rows) {
    const text = row.text.trim();
    if (text === '') return { row: row.id, field: 'text', key: 'food.steps.textRequired' };
    if ([...text].length > 2000) return { row: row.id, field: 'text', key: 'food.steps.textTooLong' };
    const minutes = row.minutes.trim();
    if (minutes !== '' && !/^\d{1,5}$/.test(minutes))
      return { row: row.id, field: 'minutes', key: 'food.steps.minutesWhole' };
  }
  return null;
}

/** The steps as the command takes them; also what tells a changed list from the stored one. */
const asInput = (rows: ReadonlyArray<Row>) =>
  rows.map(({ text, minutes }) => ({
    text: text.trim(),
    minutes: minutes.trim() === '' ? null : Number(minutes.trim()),
  }));

function StepsForm(props: RecipeStepsEditorProps & { stored: PrepStep[] }): ReactElement {
  const { prep, accountId, recipeId, online, stored } = props;
  const [rows, setRows] = useState<Row[]>(() =>
    stored.map((step, index) => ({
      id: index,
      text: step.text,
      minutes: step.minutes === null ? '' : String(step.minutes),
    })),
  );
  const nextId = useRef(stored.length);
  const [saved, setSaved] = useState(() => ({ revision: props.revision, steps: JSON.stringify(asInput(rows)) }));
  const [problem, setProblem] = useState<Problem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inFlight = useRef(false);
  const toast = useToast();
  const [list, refused] = useFocusRefusal<HTMLOListElement>();
  const watchRemoval = useFocusAfterRemoval();
  const addButton = useRef<HTMLButtonElement>(null);
  const guard = useDiscardGuard(JSON.stringify(asInput(rows)) !== saved.steps);

  const change = (next: Row[]) => {
    setRows(next);
    setProblem(null);
    setError(null);
  };
  const edit = (id: number, patch: Partial<Row>) =>
    change(rows.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  const move = (from: number, to: number) => {
    const next = [...rows];
    next.splice(to, 0, ...next.splice(from, 1));
    change(next);
  };

  const save = async (): Promise<void> => {
    if (inFlight.current) return;
    const found = problemOf(rows);
    if (found) {
      setProblem(found);
      return refused();
    }
    if (!online) return setError(t('error.offlineWrite'));
    const input = { recipeId, baseRevision: saved.revision, steps: asInput(rows) };
    inFlight.current = true;
    setBusy(true);
    setError(null);
    const done = await runWithPending(pendingKey(accountId, 'food_save_recipe_steps', recipeId), input, (operationId) =>
      prep.saveSteps(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (!done.ok) {
      if (done.error.kind === 'stale_revision') {
        const revision = await props.readRevision?.();
        // The recipe could not be read again: the next save would be refused too, so that is what is said.
        if (revision === null) return setError(tPrep('food.steps.rereadFailed'));
        // The typed steps stay; only the base of the next save moves.
        if (revision !== undefined) setSaved((prev) => ({ ...prev, revision }));
      }
      return setError(done.error.kind === 'stale_revision' ? tPrep('food.steps.stale') : t(commandMessage(done.error)));
    }
    setSaved({ revision: done.value.revision, steps: JSON.stringify(input.steps) });
    toast.show({ tone: 'ok', text: tPrep('food.steps.saved') });
  };

  const problemText = (row: Row, field: Problem['field']) =>
    problem?.row === row.id && problem.field === field ? { error: tPrep(problem.key) } : {};

  return (
    <>
      {rows.length === 0 ? <p>{tPrep('food.steps.empty')}</p> : null}
      <ol ref={list} className="food__list">
        {rows.map((row, index) => {
          const n = String(index + 1);
          return (
            <li key={row.id}>
              <TextField
                label={tPrep('food.steps.text', { n })}
                value={row.text}
                multiline
                maxLength={2000}
                onChange={(text) => edit(row.id, { text })}
                {...problemText(row, 'text')}
              />
              <NumberField
                label={tPrep('food.steps.minutes')}
                accessibleName={tPrep('food.steps.minutesName', { n })}
                integer
                value={row.minutes}
                onChange={(minutes) => edit(row.id, { minutes })}
                {...problemText(row, 'minutes')}
              />
              <Button
                variant="text"
                accessibleName={tPrep('food.steps.upName', { n })}
                locked={busy || index === 0}
                onPress={() => move(index, index - 1)}
              >
                {tPrep('food.steps.up')}
              </Button>
              <Button
                variant="text"
                accessibleName={tPrep('food.steps.downName', { n })}
                locked={busy || index === rows.length - 1}
                onPress={() => move(index, index + 1)}
              >
                {tPrep('food.steps.down')}
              </Button>
              <Button
                variant="text"
                accessibleName={tPrep('food.steps.removeName', { n })}
                locked={busy}
                onPress={() => {
                  watchRemoval(document.activeElement?.closest('li') ?? null, () => addButton.current);
                  change(rows.filter((other) => other.id !== row.id));
                }}
              >
                {tPrep('food.steps.remove')}
              </Button>
            </li>
          );
        })}
      </ol>
      <p role="alert" className="field__error">
        {error ?? ''}
      </p>
      <Button
        buttonRef={addButton}
        variant="secondary"
        locked={busy}
        onPress={() =>
          rows.length >= 100
            ? setError(tPrep('food.steps.tooMany'))
            : change([...rows, { id: nextId.current++, text: '', minutes: '' }])
        }
      >
        {tPrep('food.steps.add')}
      </Button>
      <Button variant="secondary" busy={busy} onPress={() => void save()}>
        {tPrep('food.steps.save')}
      </Button>
      {guard}
    </>
  );
}
