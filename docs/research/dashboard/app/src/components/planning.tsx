// Pieces shared by the planning views: status chips, record links named in plain words and a number ("Task 44"),
// the pick box, task rows, history, old ids, source files and the export button.
import { Fragment, useId, type ReactElement } from 'react';
import { useApp, useT } from '../ctx.tsx';
import {
  isLegalWarning,
  type HistoryEntry,
  type LegalItem,
  type LegalStatus,
  type PlanningQuestion,
  type PlanningTask,
  type QuestionKind,
  type TaskStatus,
} from '../data.ts';
import { useEdits, useTaskState } from '../edits.tsx';
import { exportFileName } from '../planningExport.ts';
import { to } from '../router.ts';
import { Chip, Empty, type Tone } from './ui.tsx';

const STATUS_TONE: Record<TaskStatus, Tone | undefined> = {
  todo: undefined,
  'in progress': 'acc',
  'partly done': 'mix',
  done: 'ok',
  dropped: 'dim',
};
const STATUS_KEY = {
  todo: 'stTodo',
  'in progress': 'stInProgress',
  'partly done': 'stPartly',
  done: 'stDone',
  dropped: 'stDropped',
} as const;
export function useStatusLabel(): (s: TaskStatus) => string {
  const t = useT();
  return (s) => t(STATUS_KEY[s]);
}
export function StatusChip({ status }: { status: TaskStatus }): ReactElement {
  const label = useStatusLabel();
  return <Chip tone={STATUS_TONE[status]}>{label(status)}</Chip>;
}

const KIND_KEY = { decision: 'kindDecision', action: 'kindAction', risk: 'kindRisk' } as const;
export function useKindLabel(): (k: QuestionKind) => string {
  const t = useT();
  return (k) => t(KIND_KEY[k]);
}
export function QuestionChips({ q }: { q: PlanningQuestion }): ReactElement {
  const t = useT();
  const kind = useKindLabel();
  return (
    <Fragment>
      <Chip tone={q.status === 'open' ? 'warn' : 'ok'}>{t(q.status === 'open' ? 'qOpen' : 'qAnswered')}</Chip>
      <Chip>{kind(q.kind)}</Chip>
    </Fragment>
  );
}

const LEGAL_KEY = {
  open: 'lgOpen',
  recorded: 'lgRecorded',
  'needs review': 'lgReview',
  fixed: 'lgFixed',
} as const satisfies Record<LegalStatus, string>;
export function LegalChip({ item }: { item: LegalItem }): ReactElement {
  const t = useT();
  return (
    <Chip tone={isLegalWarning(item) ? 'warn' : item.status === 'fixed' ? 'ok' : 'dim'}>
      {t(LEGAL_KEY[item.status])}
    </Chip>
  );
}

export function TaskLink({ n }: { n: number }): ReactElement {
  const t = useT();
  return <a href={to(`/sarcina/${n}`)}>{t('taskN', { n })}</a>;
}
export function EpicLink({ n }: { n: number }): ReactElement {
  const { data } = useApp();
  const t = useT();
  return (
    <a href={to(`/epic/${n}`)}>
      {t('epicN', { n })} · {data.p.epic.get(n)?.title}
    </a>
  );
}
export function QuestionLink({ q }: { q: PlanningQuestion }): ReactElement {
  const t = useT();
  return (
    <a href={to(`/intrebare/${q.number}`)}>
      <b>{t('questionN', { n: q.number })}</b> {q.title}
    </a>
  );
}
export function LegalLink({ item }: { item: LegalItem }): ReactElement {
  const t = useT();
  return (
    <a href={to(`/legal/${item.number}`)}>
      <b>{t('legalN', { n: item.number })}</b> {item.title}
    </a>
  );
}

export function PickBox({ n }: { n: number }): ReactElement {
  const t = useT();
  const { edits, togglePick } = useEdits();
  return (
    <label className="check">
      <input type="checkbox" checked={edits.pick.includes(n)} onChange={() => togglePick(n)} />
      <span>
        {t('pick')} <span className="sr-only">{t('taskN', { n })}</span>
      </span>
    </label>
  );
}

function TaskRow({ task }: { task: PlanningTask }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const { status, changed } = useTaskState(task);
  const openQuestions = task.needs.questions.filter((q) => data.p.question.get(q)?.status === 'open').length;
  const warnings = task.needs.legal.filter((l) => {
    const item = data.p.legal.get(l);
    return item ? isLegalWarning(item) : false;
  }).length;
  return (
    <li>
      <PickBox n={task.number} />
      <span className="grow">
        <TaskLink n={task.number} /> {task.title}
      </span>
      <StatusChip status={status} />
      {changed ? <Chip tone="acc">{t('localChange')}</Chip> : null}
      {openQuestions ? <Chip tone="warn">{t('openQuestionsN', { n: openQuestions })}</Chip> : null}
      {warnings ? <Chip tone="warn">{t('legalWarningsN', { n: warnings })}</Chip> : null}
    </li>
  );
}

export function TaskRows({ tasks }: { tasks: PlanningTask[] }): ReactElement {
  const t = useT();
  if (!tasks.length) return <span className="muted">{t('none')}</span>;
  return (
    <ul className="rows">
      {tasks.map((task) => (
        <TaskRow key={task.number} task={task} />
      ))}
    </ul>
  );
}

export function History({ entries }: { entries: HistoryEntry[] }): ReactElement {
  const t = useT();
  if (!entries.length) return <span className="muted">{t('none')}</span>;
  return (
    <ul className="rows">
      {entries.map((h, i) => (
        <li key={i}>
          <span className="grow">
            {h.date ? <time dateTime={h.date}>{h.date}</time> : null}
            {h.goal ? <span className="muted"> · {t('goalRun', { goal: h.goal })}</span> : null}
            {h.note ? <span> · {h.note}</span> : null}
            {h.step ? (
              <span>
                {' '}
                · {h.step.step}
                {h.step.status ? ` (${h.step.status})` : ''}
                {h.step.evidence ? ` · ${h.step.evidence}` : ''}
                {h.step.notes ? <span className="muted"> · {h.step.notes}</span> : null}
              </span>
            ) : null}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function OldIds({ was }: { was: string[] }): ReactElement | null {
  const t = useT();
  if (!was.length) return null;
  return (
    <p className="small" translate="no">
      {t('oldIds')}: {was.join(', ')}
    </p>
  );
}

export function SourceFiles({ files }: { files: string[] }): ReactElement | null {
  const t = useT();
  if (!files.length) return null;
  return (
    <p className="small">
      {t('sourceFiles')}:{' '}
      {files.map((f, i) => (
        <Fragment key={f}>
          {i > 0 ? ', ' : null}
          <code translate="no">{f}</code>
        </Fragment>
      ))}
    </p>
  );
}

/** Downloads the export file of planning/README.md; no request leaves the browser. */
export function ExportButton(): ReactElement {
  const t = useT();
  const { current, count } = useEdits();
  const hint = useId();
  const download = () => {
    const file = { ...current, exportedAt: new Date().toISOString() };
    const blob = new Blob([`${JSON.stringify(file, null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportFileName(file);
    document.body.append(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };
  return (
    <span className="toolbar">
      <button type="button" className="btn pri" onClick={download} aria-describedby={hint} disabled={count === 0}>
        {t('exportButton', { n: count })}
      </button>
      <span id={hint} className="small">
        {t('exportHint')}
      </span>
    </span>
  );
}

export function NothingHere(): ReactElement {
  const t = useT();
  return <Empty>{t('notFound')}</Empty>;
}
