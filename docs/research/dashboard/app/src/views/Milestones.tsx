// Milestones (the home page): the four milestones with their task counts by status and the open questions and legal
// warnings their tasks need; and one milestone's page: its tasks by epic and every question it needs.
import { useId, type ReactElement } from 'react';
import { useApp, useLocale, useT } from '../ctx.tsx';
import {
  TASK_STATUSES,
  countByStatus,
  isLegalWarning,
  legalOfTasks,
  questionsOfTasks,
  type PlanningMilestone,
  type PlanningTask,
} from '../data.ts';
import { useEdits, useMilestoneText } from '../edits.tsx';
import { to } from '../router.ts';
import { BarRow, Crumbs, Kicker, Panel, formatNumber } from '../components/ui.tsx';
import {
  EpicLink,
  LegalChip,
  LegalLink,
  NothingHere,
  OldIds,
  QuestionChips,
  QuestionLink,
  SourceFiles,
  TaskRows,
  useStatusLabel,
} from '../components/planning.tsx';

function StatusBars({ tasks }: { tasks: PlanningTask[] }): ReactElement {
  const locale = useLocale();
  const label = useStatusLabel();
  const counts = countByStatus(tasks);
  const f = (n: number) => formatNumber(locale, n);
  return (
    <div>
      {TASK_STATUSES.map((s) => (
        <BarRow
          key={s}
          label={label(s)}
          value={counts[s]}
          max={tasks.length}
          tone={s === 'done' ? 'pass' : s === 'in progress' || s === 'partly done' ? 'mix' : undefined}
          format={f}
        />
      ))}
    </div>
  );
}

function MilestoneCard({ m }: { m: PlanningMilestone }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const text = useMilestoneText(m);
  const tasks = data.p.tasksOfMilestone.get(m.id) ?? [];
  const open = questionsOfTasks(data.p, tasks).filter((q) => q.status === 'open');
  const warnings = legalOfTasks(data.p, tasks).filter(isLegalWarning);
  const headingId = useId();
  return (
    <section className="panel" aria-labelledby={headingId}>
      <Kicker>{t('milestoneTasks', { n: tasks.length })}</Kicker>
      <h2 id={headingId}>
        <a href={to(`/etapa/${m.id}`)}>{text.name || m.name}</a>
      </h2>
      <p className="muted">{text.description}</p>
      <StatusBars tasks={tasks} />
      <details>
        <summary>{t('openQuestionsN', { n: open.length })}</summary>
        {open.length ? (
          <ul className="rows">
            {open.map((q) => (
              <li key={q.number}>
                <span className="grow">
                  <QuestionLink q={q} />
                </span>
                <QuestionChips q={q} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t('none')}</p>
        )}
      </details>
      <details>
        <summary>{t('legalWarningsN', { n: warnings.length })}</summary>
        {warnings.length ? (
          <ul className="rows">
            {warnings.map((l) => (
              <li key={l.number}>
                <span className="grow">
                  <LegalLink item={l} />
                </span>
                <LegalChip item={l} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t('none')}</p>
        )}
      </details>
    </section>
  );
}

export function Milestones(): ReactElement {
  const { data } = useApp();
  const t = useT();
  const openQuestions = data.planning.questions.filter((q) => q.status === 'open').length;
  return (
    <div className="story">
      <h1>{t('milestonesTitle')}</h1>
      <p className="lead">
        {t('milestonesLead', {
          tasks: data.planning.tasks.length,
          epics: data.planning.epics.length,
          questions: openQuestions,
        })}
      </p>
      <p className="toolbar">
        <a className="btn" href={to('/intrebari')}>
          {t('allOpenQuestions', { n: openQuestions })}
        </a>
        <a className="btn" href={to('/legal')}>
          {t('navLegal')}
        </a>
      </p>
      <Panel title={t('overallStatus', { n: data.planning.tasks.length })}>
        <StatusBars tasks={data.planning.tasks} />
        <p>
          <a href={to('/fluxuri')}>{t('seeFlows', { n: data.planning.web.flows.length })}</a>
        </p>
      </Panel>
      <div className="grid2">
        {data.planning.milestones.map((m) => (
          <MilestoneCard key={m.id} m={m} />
        ))}
      </div>
    </div>
  );
}

function MilestoneForm({ m }: { m: PlanningMilestone }): ReactElement {
  const t = useT();
  const { setMilestone } = useEdits();
  const text = useMilestoneText(m);
  return (
    <Panel title={t('editMilestone')}>
      <div className="form">
        <label>
          {t('milestoneName')}
          <input value={text.name} onChange={(e) => setMilestone(m.id, { name: e.target.value })} />
        </label>
        <label>
          {t('milestoneDescription')}
          <textarea value={text.description} onChange={(e) => setMilestone(m.id, { description: e.target.value })} />
        </label>
        <p className="small">{t('localOnly')}</p>
      </div>
    </Panel>
  );
}

export function MilestoneDetail({ id }: { id: string }): ReactElement {
  const { data } = useApp();
  const m = data.p.milestone.get(id);
  return m ? <MilestonePage m={m} /> : <NothingHere />;
}

function MilestonePage({ m }: { m: PlanningMilestone }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const text = useMilestoneText(m);
  const tasks = data.p.tasksOfMilestone.get(m.id) ?? [];
  const byEpic = new Map<number, PlanningTask[]>();
  for (const task of tasks) {
    const list = byEpic.get(task.epic);
    if (list) list.push(task);
    else byEpic.set(task.epic, [task]);
  }
  const epics = [...byEpic.keys()].sort((a, b) => a - b);
  const questions = questionsOfTasks(data.p, tasks);
  const open = questions.filter((q) => q.status === 'open');
  const legal = legalOfTasks(data.p, tasks);
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [text.name || m.name]]} />
      <h1>{text.name || m.name}</h1>
      <p className="lead">{text.description}</p>
      <OldIds was={m.was} />
      <section className="grid2">
        <Panel title={t('tasksByStatus', { n: tasks.length })}>
          <StatusBars tasks={tasks} />
        </Panel>
        <MilestoneForm m={m} />
      </section>
      <Panel title={t('questionsItNeeds', { n: questions.length, open: open.length })} id="questions">
        {questions.length ? (
          <ul className="rows">
            {questions.map((q) => (
              <li key={q.number}>
                <span className="grow">
                  <QuestionLink q={q} />
                </span>
                <QuestionChips q={q} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{t('none')}</p>
        )}
        <p>
          <a href={to('/intrebari', { etapa: m.id })}>{t('answerThem')}</a>
        </p>
      </Panel>
      {legal.length ? (
        <Panel title={t('legalTouched', { n: legal.length })}>
          <p className="warnbox">{t('legalNeverBlocks')}</p>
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
        </Panel>
      ) : null}
      <h2>{t('tasksByEpic', { n: epics.length })}</h2>
      {epics.map((e) => (
        <section key={e} className="panel">
          <h3>
            <EpicLink n={e} />
          </h3>
          <TaskRows tasks={byEpic.get(e) ?? []} />
        </section>
      ))}
      <SourceFiles files={m.sourceFiles} />
    </div>
  );
}
