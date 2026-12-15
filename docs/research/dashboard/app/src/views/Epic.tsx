// One epic (a feature): its tasks in every milestone, the tasks of other epics that also serve it, and its questions.
import type { ReactElement } from 'react';
import { useApp, useT } from '../ctx.tsx';
import { Chip, Crumbs, Panel } from '../components/ui.tsx';
import {
  History,
  NothingHere,
  OldIds,
  QuestionChips,
  QuestionLink,
  SourceFiles,
  TaskRows,
} from '../components/planning.tsx';

export function EpicView({ n }: { n: number }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const epic = data.p.epic.get(n);
  if (!epic) return <NothingHere />;
  const tasks = data.p.tasksOfEpic.get(n) ?? [];
  const also = data.p.alsoOfEpic.get(n) ?? [];
  const questions = epic.questions.map((q) => data.p.question.get(q)).filter((q) => q !== undefined);
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('epicN', { n })]]} />
      <h1>
        {t('epicN', { n })} · {epic.title}
      </h1>
      {epic.summary ? <p className="lead">{epic.summary}</p> : null}
      <p className="chips">
        {epic.feature ? (
          <Chip title={t('featureHint')}>
            <span translate="no">{epic.feature}</span>
          </Chip>
        ) : (
          <Chip tone="acc">{t('noFeature')}</Chip>
        )}
        <Chip>{t('milestoneTasks', { n: tasks.length })}</Chip>
      </p>
      <OldIds was={epic.was} />
      {data.planning.milestones.map((m) => {
        const list = tasks.filter((task) => task.milestone === m.id);
        return list.length ? (
          <Panel key={m.id} title={`${m.name} · ${t('milestoneTasks', { n: list.length })}`}>
            <TaskRows tasks={list} />
          </Panel>
        ) : null;
      })}
      {also.length ? (
        <Panel title={t('alsoServes', { n: also.length })}>
          <TaskRows tasks={also} />
        </Panel>
      ) : null}
      <Panel title={t('epicQuestions', { n: questions.length })}>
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
      </Panel>
      <Panel title={t('history', { n: epic.history.length })}>
        <History entries={epic.history} />
      </Panel>
      <SourceFiles files={epic.sourceFiles} />
    </div>
  );
}
