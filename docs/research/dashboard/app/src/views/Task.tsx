// One task: what it needs to be finished (questions with their answers, other tasks, acceptance checks, tests, and
// legal items as warnings that never block), its evidence and history, and the local edits (status, milestone, pick).
import type { ReactElement } from 'react';
import { useApp, useT } from '../ctx.tsx';
import { TASK_STATUSES, type PlanningTask, type TaskStatus } from '../data.ts';
import { useEdits, useTaskState } from '../edits.tsx';
import { to } from '../router.ts';
import { Chip, Crumbs, Field, Panel } from '../components/ui.tsx';
import {
  EpicLink,
  History,
  LegalChip,
  LegalLink,
  NothingHere,
  OldIds,
  PickBox,
  QuestionChips,
  QuestionLink,
  SourceFiles,
  StatusChip,
  TaskLink,
  TaskRows,
  useStatusLabel,
} from '../components/planning.tsx';

function TaskForm({ task }: { task: PlanningTask }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const label = useStatusLabel();
  const { setTask } = useEdits();
  const state = useTaskState(task);
  const n = task.number;
  return (
    <Panel title={t('editTask')}>
      <div className="form">
        <label>
          {t('status')}
          <select value={state.status} onChange={(e) => setTask(n, { status: e.target.value as TaskStatus })}>
            {TASK_STATUSES.map((s) => (
              <option key={s} value={s}>
                {label(s)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('milestone')}
          <select value={state.milestone} onChange={(e) => setTask(n, { milestone: e.target.value })}>
            {data.planning.milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <PickBox n={n} />
        <p className="small">{t('localOnly')}</p>
      </div>
    </Panel>
  );
}

function Answer({ stored, local }: { stored: string; local: string | undefined }): ReactElement | null {
  const t = useT();
  return (
    <span className="grow small" style={{ flexBasis: '100%' }}>
      {stored ? (
        <span>
          {t('answer')}: {stored}
        </span>
      ) : null}
      {local?.trim() && local.trim() !== stored.trim() ? (
        <span>
          {' '}
          · {t('yourAnswer')}: {local}
        </span>
      ) : null}
      {!stored && !local?.trim() ? <span>{t('noAnswerYet')}</span> : null}
    </span>
  );
}

export function TaskView({ n }: { n: number }): ReactElement {
  const { data } = useApp();
  const task = data.p.task.get(n);
  return task ? <TaskPage task={task} /> : <NothingHere />;
}

function TaskPage({ task }: { task: PlanningTask }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const { edits } = useEdits();
  const state = useTaskState(task);
  const n = task.number;
  const milestone = data.p.milestone.get(task.milestone);
  const epicQuestions = data.p.epic.get(task.epic)?.questions ?? [];
  const questionNumbers = [...new Set([...task.needs.questions, ...epicQuestions])];
  const questions = questionNumbers.map((q) => data.p.question.get(q)).filter((q) => q !== undefined);
  const legal = task.needs.legal.map((l) => data.p.legal.get(l)).filter((l) => l !== undefined);
  const neededBy = data.p.tasksNeedingTask.get(n) ?? [];
  return (
    <div className="story">
      <Crumbs
        items={[
          [t('navHome'), '#/'],
          [milestone?.name ?? task.milestone, to(`/etapa/${task.milestone}`)],
          [t('epicN', { n: task.epic }), to(`/epic/${task.epic}`)],
          [t('taskN', { n })],
        ]}
      />
      <h1>
        {t('taskN', { n })} · {task.title}
      </h1>
      <p className="chips">
        <StatusChip status={state.status} />
        <Chip>{data.p.milestone.get(state.milestone)?.name ?? state.milestone}</Chip>
        {state.changed ? <Chip tone="acc">{t('localChange')}</Chip> : null}
      </p>
      <OldIds was={task.was} />
      {task.excerpt ? <p className="lead">{task.excerpt}</p> : null}
      <section className="grid2">
        <Panel title={t('whereItSits')}>
          <Field label={t('epic')}>
            <EpicLink n={task.epic} />
          </Field>
          {task.alsoEpics.length ? (
            <Field label={t('alsoEpics')}>
              <span className="chips">
                {task.alsoEpics.map((e) => (
                  <a key={e} className="chip" href={to(`/epic/${e}`)}>
                    {t('epicN', { n: e })}
                  </a>
                ))}
              </span>
            </Field>
          ) : null}
          <Field label={t('evidence')}>{task.evidence || <span className="muted">{t('none')}</span>}</Field>
        </Panel>
        <TaskForm task={task} />
      </section>
      <h2>{t('needsTitle')}</h2>
      <Panel title={t('needsQuestions', { n: questions.length })}>
        {questions.length ? (
          <ul className="rows">
            {questions.map((q) => (
              <li key={q.number}>
                <span className="grow">
                  <QuestionLink q={q} />
                  {!task.needs.questions.includes(q.number) ? <span className="small"> · {t('viaEpic')}</span> : null}
                </span>
                <QuestionChips q={q} />
                <Answer stored={q.answer} local={edits.answers[q.number]} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t('none')}</p>
        )}
        {questions.some((q) => q.status === 'open') ? <p className="small">{t('questionsNeverBlock')}</p> : null}
      </Panel>
      <Panel title={t('needsTasks', { n: task.needs.tasks.length })}>
        {task.needs.tasks.length ? (
          <TaskRows tasks={task.needs.tasks.map((x) => data.p.task.get(x)).filter((x) => x !== undefined)} />
        ) : (
          <p className="muted">{t('none')}</p>
        )}
      </Panel>
      <Panel title={t('needsAcceptance', { n: task.needs.acceptance.length })}>
        {task.needs.acceptance.length ? (
          <ul className="rows">
            {task.needs.acceptance.map((a, i) => (
              <li key={i}>{'ref' in a ? <code translate="no">{a.ref}</code> : <span>{a.text}</span>}</li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t('none')}</p>
        )}
      </Panel>
      <Panel title={t('needsTests', { n: task.needs.tests.length })}>
        {task.needs.tests.length ? (
          <p className="chips">
            {task.needs.tests.map((x) => (
              <Chip key={x}>
                <span translate="no">{x}</span>
              </Chip>
            ))}
          </p>
        ) : (
          <p className="muted">{t('none')}</p>
        )}
        <p className="small">
          {t('testsWhere')} <code>docs/flow-06/test-matrix.md</code>
        </p>
      </Panel>
      <Panel title={t('needsLegal', { n: legal.length })}>
        {legal.length ? (
          <div className="warnbox" role="note">
            <p>{t('legalNeverBlocks')}</p>
            <ul className="rows">
              {legal.map((l) => (
                <li key={l.number}>
                  <span className="grow">
                    <LegalLink item={l} />
                  </span>
                  <LegalChip item={l} />
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="muted">{t('none')}</p>
        )}
      </Panel>
      {neededBy.length ? (
        <Panel title={t('neededBy', { n: neededBy.length })}>
          <ul className="rows">
            {neededBy.map((x) => (
              <li key={x.number}>
                <span className="grow">
                  <TaskLink n={x.number} /> {x.title}
                </span>
                <StatusChip status={x.status} />
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
      <Panel title={t('history', { n: task.history.length })}>
        <History entries={task.history} />
      </Panel>
      <SourceFiles files={task.sourceFiles} />
    </div>
  );
}
