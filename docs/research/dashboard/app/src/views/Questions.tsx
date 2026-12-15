// Questions: every question only the owner can answer, filtered by milestone, kind and status, with an answer box on
// each so many can be answered at once and exported together; and one question's page.
import { useId, type ReactElement } from 'react';
import { useApp, useT } from '../ctx.tsx';
import { QUESTION_KINDS, questionMilestones, type PlanningQuestion } from '../data.ts';
import { useEdits } from '../edits.tsx';
import { replaceParams, to } from '../router.ts';
import { Crumbs, Empty, Field, Panel } from '../components/ui.tsx';
import {
  EpicLink,
  ExportButton,
  NothingHere,
  OldIds,
  QuestionChips,
  SourceFiles,
  StatusChip,
  TaskLink,
  useKindLabel,
} from '../components/planning.tsx';

function AnswerBox({ q }: { q: PlanningQuestion }): ReactElement {
  const t = useT();
  const { edits, setAnswer } = useEdits();
  const id = useId();
  return (
    <div className="answer">
      {q.answer ? (
        <p className="small">
          {t(q.status === 'open' ? 'partialAnswer' : 'answer')}: {q.answer}
        </p>
      ) : null}
      <label htmlFor={id}>{t('answerTo', { n: q.number })}</label>
      <textarea id={id} value={edits.answers[q.number] ?? ''} onChange={(e) => setAnswer(q.number, e.target.value)} />
    </div>
  );
}

function QuestionCard({ q }: { q: PlanningQuestion }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const milestones = [...questionMilestones(data.p, q.number)];
  const tasks = data.p.tasksNeedingQuestion.get(q.number) ?? [];
  const headingId = useId();
  return (
    <li>
      <section className="panel" aria-labelledby={headingId}>
        <h2 id={headingId}>
          <a href={to(`/intrebare/${q.number}`)}>{t('questionN', { n: q.number })}</a> · {q.title}
        </h2>
        <p className="chips">
          <QuestionChips q={q} />
          {milestones.map((m) => (
            <a key={m} className="chip" href={to(`/etapa/${m}`)}>
              {data.p.milestone.get(m)?.name ?? m}
            </a>
          ))}
          <span className="small">{t('neededByTasks', { n: tasks.length })}</span>
        </p>
        {q.excerpt ? <p className="muted">{q.excerpt}</p> : null}
        <AnswerBox q={q} />
        <OldIds was={q.was} />
      </section>
    </li>
  );
}

export function Questions({ params }: { params: URLSearchParams }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const kindLabel = useKindLabel();
  const milestone = params.get('etapa') ?? '';
  const kind = params.get('tip') ?? '';
  const status = params.get('stare') ?? 'open';
  const set = (patch: Record<string, string>) =>
    replaceParams({ etapa: milestone, tip: kind, stare: status === 'open' ? '' : status, ...patch });
  const shown = data.planning.questions.filter(
    (q) =>
      (status === 'all' || q.status === status) &&
      (!kind || q.kind === kind) &&
      (!milestone || questionMilestones(data.p, q.number).has(milestone)),
  );
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navQuestions')]]} />
      <h1>{t('questionsTitle')}</h1>
      <p className="lead">{t('questionsLead')}</p>
      <div className="filters" role="group" aria-label={t('filters')}>
        <label>
          {t('milestone')}
          <select value={milestone} onChange={(e) => set({ etapa: e.target.value })}>
            <option value="">{t('all')}</option>
            {data.planning.milestones.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('kind')}
          <select value={kind} onChange={(e) => set({ tip: e.target.value })}>
            <option value="">{t('all')}</option>
            {QUESTION_KINDS.map((k) => (
              <option key={k} value={k}>
                {kindLabel(k)}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('status')}
          <select value={status} onChange={(e) => set({ stare: e.target.value === 'open' ? '' : e.target.value })}>
            <option value="open">{t('qOpen')}</option>
            <option value="answered">{t('qAnswered')}</option>
            <option value="all">{t('all')}</option>
          </select>
        </label>
      </div>
      <p className="toolbar" aria-live="polite">
        <span>{t('showingQuestions', { n: shown.length, total: data.planning.questions.length })}</span>
      </p>
      <ExportButton />
      {shown.length ? (
        <ul className="qlist" aria-label={t('questionsTitle')}>
          {shown.map((q) => (
            <QuestionCard key={q.number} q={q} />
          ))}
        </ul>
      ) : (
        <Empty>{t('noMatch')}</Empty>
      )}
      {shown.length ? <ExportButton /> : null}
    </div>
  );
}

export function QuestionDetail({ n }: { n: number }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const q = data.p.question.get(n);
  if (!q) return <NothingHere />;
  const tasks = data.p.tasksNeedingQuestion.get(n) ?? [];
  const epics = data.p.epicsAskingQuestion.get(n) ?? [];
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navQuestions'), '#/intrebari'], [t('questionN', { n })]]} />
      <h1>
        {t('questionN', { n })} · {q.title}
      </h1>
      <p className="chips">
        <QuestionChips q={q} />
      </p>
      <OldIds was={q.was} />
      {q.excerpt ? <p className="lead">{q.excerpt}</p> : null}
      <section className="grid2">
        <Panel title={t('answerTitle')}>
          <AnswerBox q={q} />
          <p className="small">{t('questionsNeverBlock')}</p>
          <ExportButton />
        </Panel>
        <Panel title={t('whoNeedsIt')}>
          <Field label={t('needsTasks', { n: tasks.length })}>
            {tasks.length ? (
              <ul className="rows">
                {tasks.map((x) => (
                  <li key={x.number}>
                    <span className="grow">
                      <TaskLink n={x.number} /> {x.title}
                    </span>
                    <StatusChip status={x.status} />
                  </li>
                ))}
              </ul>
            ) : (
              <span className="muted">{t('none')}</span>
            )}
          </Field>
          {epics.length ? (
            <Field label={t('epicsAsking', { n: epics.length })}>
              <ul className="rows">
                {epics.map((e) => (
                  <li key={e.number}>
                    <EpicLink n={e.number} />
                  </li>
                ))}
              </ul>
            </Field>
          ) : null}
        </Panel>
      </section>
      <SourceFiles files={q.sourceFiles} />
    </div>
  );
}
