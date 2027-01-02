// The routine editor (F-010, Task 767; RT-132 new, RT-133 one routine): name, day and the exercises in order with their
// sets, repetitions or seconds and rest, saved by one command. A routine changed elsewhere is named and never
// overwritten; one someone else wrote is saved as a personal copy (ADR-042, Question 129).
import { useCallback, useEffect, useRef, useState, type ComponentType, type ReactElement } from 'react';
import {
  addRow,
  changeRow,
  checkRoutineDraft,
  draftChanged,
  draftOf,
  moveRow,
  newRow,
  removeRow,
  routineSaveText,
  type RoutineDraft,
  type RoutineProblem,
  type RoutineRow,
} from '@reps/app-core/routine-editor';
import { t } from '@reps/i18n';
import { tRoutineEditor } from '@reps/i18n/routine-editor';
import { tRoutines } from '@reps/i18n/routines';
import type { RoutineServer } from '@reps/domain-strength';
import type { Exercise, Routine, RoutineInput } from '@reps/domain-strength/model';
import type { Uuid } from '@reps/shared/ids';
import {
  afterDialogClosed,
  Banner,
  Button,
  Checkbox,
  ChoiceGroup,
  DiscardConfirm,
  EmptyState,
  LoadingState,
  NumberField,
  ReadError,
  TextField,
  useDocumentTitle,
  useFocusAfterRemoval,
  useFocusRefusal,
  useFocusWhenLost,
  useLeaveGuard,
  useToast,
} from '../../../ui-kit/index.ts';
import type { CatalogProps } from './catalog.tsx';
import { ExercisePicker } from './dialogs.tsx';
import type { PlaceParts } from './places.tsx';
import { Problem, sendOnce, type StrengthContext } from './shared.tsx';
import './strength.css';

/** The routine as read (null for a new one), the form it gave and the form as typed. */
type Form = { routine: Routine | null; loaded: RoutineDraft; draft: RoutineDraft };
type State = Form | 'loading' | 'failed' | 'missing';
type SaveInput = { routineId: Uuid | null; baseRevision: number | null; routine: RoutineInput };

const formOf = (routine: Routine | null): Form => {
  const loaded = draftOf(routine);
  return { routine, loaded, draft: loaded };
};

const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;
/** The first field of a row, focused when the row is added. */
const setsId = (key: string) => `${key}-sets`;

export function RoutineEditorScreen({
  ctx,
  server,
  routineId,
  routinesPath,
  places,
  Catalog,
}: {
  ctx: StrengthContext;
  server: RoutineServer;
  /** null = a new routine. */
  routineId: Uuid | null;
  routinesPath: string;
  places?: PlaceParts | undefined;
  Catalog?: ComponentType<CatalogProps> | undefined;
}): ReactElement {
  const { accountId, data, sessionEnded } = ctx;
  const toast = useToast();
  const title = tRoutineEditor(routineId === null ? 'editor.newTitle' : 'editor.editTitle');
  useDocumentTitle(title);
  const [state, setState] = useState<State>(() => (routineId === null ? formOf(null) : 'loading'));
  const [problems, setProblems] = useState<RoutineProblem[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [busy, setBusy] = useState(false);
  // A save without an answer may have been applied: it goes again as it was, and the form waits for the answer.
  const [held, setHeld] = useState<SaveInput | null>(null);
  const [status, setStatus] = useState('');
  const [picking, setPicking] = useState(false);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [exercisesFailed, setExercisesFailed] = useState(false);
  const [exercisesAttempt, setExercisesAttempt] = useState(0);
  const [leaving, setLeaving] = useState<(() => void) | null>(null);
  const [form, refused] = useFocusRefusal<HTMLFormElement>();
  const watchRemoval = useFocusAfterRemoval();
  const addButton = useRef<HTMLButtonElement>(null);
  const moved = useRef<HTMLElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  // Loading the current routine takes its button away.
  useFocusWhenLost(stale, () => heading.current);

  const dirty = typeof state === 'object' && draftChanged(state.draft, state.loaded);
  const release = useLeaveGuard(dirty, (proceed) => setLeaving(() => proceed));

  const read = useCallback(async (): Promise<Exclude<State, 'loading'>> => {
    const found = await server.listRoutines();
    if (!found.ok) {
      if (found.error.kind === 'unauthenticated') sessionEnded();
      return 'failed';
    }
    const routine = found.value.find((r) => r.id === routineId);
    return routine ? formOf(routine) : 'missing';
  }, [server, routineId, sessionEnded]);

  useEffect(() => {
    if (routineId === null) return;
    let live = true;
    void read().then((next) => live && setState(next));
    return () => {
      live = false;
    };
    // Once per routine: `read` follows the shell's callbacks, and reading again would replace what was typed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [server, routineId]);

  useEffect(() => {
    let live = true;
    void data.listExercises().then((found) => {
      if (!live) return;
      setExercisesFailed(!found.ok);
      if (found.ok) setExercises(found.value);
    });
    return () => {
      live = false;
    };
  }, [data, exercisesAttempt]);

  // A moved row can drop the focus of the button that moved it.
  useEffect(() => {
    moved.current?.focus();
    moved.current = null;
  });

  const retry = () => {
    setState('loading');
    void read().then(setState);
  };

  if (typeof state !== 'object') {
    return (
      <section className="strength">
        <h1 ref={heading} tabIndex={-1} className="screen__title">
          {title}
        </h1>
        {state === 'loading' ? <LoadingState rows={3} /> : null}
        {state === 'failed' ? <ReadError text={tRoutines('routines.loadFailed')} onRetry={retry} /> : null}
        {state === 'missing' ? (
          <>
            <EmptyState text={tRoutineEditor('editor.notFound')} />
            <Button variant="secondary" onPress={() => ctx.nav.go(routinesPath)}>
              {tRoutineEditor('editor.back')}
            </Button>
          </>
        ) : null}
      </section>
    );
  }

  const { routine, draft } = state;
  const change = (next: RoutineDraft) => setState({ ...state, draft: next });
  const errorOf = (field: RoutineProblem['field'], row?: string) => {
    const found = problems.find((p) => p.field === field && p.row === row);
    return found ? { error: tRoutineEditor(found.message) } : {};
  };

  const save = async () => {
    if (busy) return;
    setProblem(null);
    setStale(false);
    let input = held;
    if (!input) {
      const checked = checkRoutineDraft(draft);
      if (!checked.ok) {
        setProblems(checked.error);
        return refused();
      }
      input = { routineId, baseRevision: routine?.revision ?? null, routine: checked.value };
    }
    const sent = input;
    setProblems([]);
    setBusy(true);
    const done = await sendOnce(accountId, `saveRoutine:${routineId ?? 'new'}`, sent, (o) =>
      server.saveRoutine(sent, o),
    );
    setBusy(false);
    const kind = done.ok ? null : done.error.kind;
    if (kind === 'unconfirmed') setHeld(sent);
    else if (kind !== 'offline') setHeld(null);
    if (done.ok) {
      // Left meanwhile: nothing moves the screen the person is on now.
      if (!mounted.current) return toast.show({ text: tRoutineEditor('editor.saved'), tone: 'ok' });
      release();
      toast.show({ text: tRoutineEditor('editor.saved'), tone: 'ok' }, { afterNavigation: true });
      return ctx.nav.go(routinesPath, { replace: true });
    }
    if (done.error.kind === 'unauthenticated') sessionEnded();
    setStale(done.error.kind === 'stale_revision');
    setProblem(routineSaveText(done.error));
  };

  /** The person's own choice after a stale answer: the current routine replaces what is typed. */
  const loadCurrent = async () => {
    const next = await read();
    if (next === 'failed') return setProblem(tRoutines('routines.loadFailed'));
    setStale(false);
    setProblem(null);
    setProblems([]);
    setState(next);
  };

  const add = (exercise: Exercise) => {
    const row = newRow(exercise);
    // A created exercise may arrive late: it joins what is typed by then, and takes the focus from no field.
    setState((now) => (typeof now === 'object' ? { ...now, draft: addRow(now.draft, row) } : now));
    setPicking(false);
    afterDialogClosed(() => {
      if (!(document.activeElement instanceof HTMLInputElement)) document.getElementById(setsId(row.key))?.focus();
    });
  };

  const move = (row: RoutineRow, by: -1 | 1) => {
    const next = moveRow(draft, row.key, by);
    if (next === draft) return;
    moved.current = document.activeElement as HTMLElement | null;
    change(next);
    const position = next.rows.findIndex((r) => r.key === row.key) + 1;
    setStatus(
      tRoutineEditor('editor.moved', {
        name: row.exerciseName,
        position: String(position),
        total: String(next.rows.length),
      }),
    );
  };

  const remove = (row: RoutineRow) => {
    watchRemoval(document.getElementById(row.key), () => addButton.current);
    change(removeRow(draft, row.key));
    setStatus(tRoutineEditor('editor.removed', { name: row.exerciseName }));
  };

  return (
    <section className="strength">
      <h1 ref={heading} tabIndex={-1} className="screen__title">
        {title}
      </h1>
      {routine !== null && routine.authorId !== accountId ? (
        <Banner tone="info" text={tRoutineEditor('editor.copyNote')} />
      ) : null}
      <form
        ref={form}
        className="strength__pane"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="strength__pane" inert={busy || held !== null || undefined}>
          <TextField
            label={tRoutineEditor('editor.name')}
            value={draft.name}
            onChange={(name) => change({ ...draft, name })}
            {...errorOf('name')}
          />
          <ChoiceGroup
            legend={tRoutineEditor('editor.day')}
            value={draft.weekday}
            options={[
              ...DAYS.map((day) => ({ value: String(day), label: tRoutines(`routines.day.${day}`) })),
              { value: '', label: tRoutines('routines.noDay') },
            ]}
            onChange={(weekday) => change({ ...draft, weekday })}
            appearance="chips"
          />
          <h2>{tRoutineEditor('editor.exercises')}</h2>
          {draft.rows.length === 0 ? <EmptyState text={tRoutineEditor('editor.empty')} /> : null}
          <ol className="strength__list">
            {draft.rows.map((row, index) => {
              const named = (action: string) => tRoutineEditor('editor.named', { action, name: row.exerciseName });
              const set = (patch: Partial<RoutineRow>) => change(changeRow(draft, row.key, patch));
              const low = tRoutineEditor(row.hold ? 'editor.secondsLow' : 'editor.repsLow');
              const high = tRoutineEditor(row.hold ? 'editor.secondsHigh' : 'editor.repsHigh');
              const sets = tRoutineEditor('editor.sets');
              const rest = tRoutineEditor('editor.rest');
              return (
                <li key={row.key} id={row.key} className="strength__card">
                  <h3>{row.exerciseName}</h3>
                  <NumberField
                    id={setsId(row.key)}
                    label={sets}
                    accessibleName={named(sets)}
                    integer
                    value={row.sets}
                    onChange={(value) => set({ sets: value })}
                    {...errorOf('targetSets', row.key)}
                  />
                  <Checkbox
                    label={tRoutineEditor('editor.hold')}
                    accessibleName={named(tRoutineEditor('editor.hold'))}
                    checked={row.hold}
                    onChange={(hold) => set({ hold })}
                  />
                  <div className="strength__row strength__row--top">
                    <NumberField
                      label={low}
                      accessibleName={named(low)}
                      integer
                      value={row.low}
                      onChange={(value) => set({ low: value })}
                      {...errorOf('repsLow', row.key)}
                    />
                    <NumberField
                      label={high}
                      accessibleName={named(high)}
                      integer
                      value={row.high}
                      hint={tRoutineEditor('editor.highHint')}
                      onChange={(value) => set({ high: value })}
                      {...errorOf('repsHigh', row.key)}
                    />
                  </div>
                  <NumberField
                    label={rest}
                    accessibleName={named(rest)}
                    integer
                    value={row.rest}
                    hint={tRoutineEditor('editor.restHint')}
                    onChange={(value) => set({ rest: value })}
                    {...errorOf('restSeconds', row.key)}
                  />
                  <div className="strength__actions">
                    <Button
                      variant="text"
                      accessibleName={named(tRoutineEditor('editor.moveUp'))}
                      locked={index === 0}
                      onPress={() => move(row, -1)}
                    >
                      {tRoutineEditor('editor.moveUp')}
                    </Button>
                    <Button
                      variant="text"
                      accessibleName={named(tRoutineEditor('editor.moveDown'))}
                      locked={index === draft.rows.length - 1}
                      onPress={() => move(row, 1)}
                    >
                      {tRoutineEditor('editor.moveDown')}
                    </Button>
                    <Button
                      variant="text"
                      accessibleName={named(tRoutineEditor('editor.remove'))}
                      onPress={() => remove(row)}
                    >
                      {tRoutineEditor('editor.remove')}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ol>
          <Problem text={errorOf('lines').error ?? null} />
          <Button variant="secondary" icon="plus" buttonRef={addButton} onPress={() => setPicking(true)}>
            {tRoutineEditor('editor.addExercise')}
          </Button>
        </div>
        <p className="visually-hidden" role="status">
          {status}
        </p>
        <Problem text={problem} />
        {stale ? (
          <>
            <p>{tRoutineEditor('editor.loadCurrentHint')}</p>
            <Button variant="secondary" onPress={() => void loadCurrent()}>
              {tRoutineEditor('editor.loadCurrent')}
            </Button>
          </>
        ) : null}
        <Button variant="primary" type="submit" busy={busy}>
          {t('action.save')}
        </Button>
      </form>
      <ExercisePicker
        ctx={ctx}
        open={picking}
        exercises={exercises}
        places={places}
        Catalog={Catalog}
        used={new Set(draft.rows.map((row) => row.exerciseId))}
        usedText={tRoutineEditor('editor.used')}
        loadError={
          exercisesFailed ? (
            <ReadError
              text={tRoutineEditor('editor.exercisesFailed')}
              onRetry={() => setExercisesAttempt((n) => n + 1)}
            />
          ) : null
        }
        onPick={add}
        onCreated={(exercise) => {
          setExercises((all) => (all.some((e) => e.id === exercise.id) ? all : [...all, exercise]));
          add(exercise);
        }}
        onClose={() => setPicking(false)}
      />
      <DiscardConfirm
        open={leaving !== null}
        onKeep={() => setLeaving(null)}
        onDiscard={() => {
          const proceed = leaving;
          setLeaving(null);
          if (!proceed) return;
          afterDialogClosed(() => {
            release();
            proceed();
          });
        }}
      />
    </section>
  );
}
