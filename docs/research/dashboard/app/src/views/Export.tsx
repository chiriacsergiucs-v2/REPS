// Export: the local changes (answers, task moves and statuses, milestone names, picked tasks) as the file
// planning/README.md describes, to download and apply with `pnpm plan:apply <file>`.
import type { ReactElement } from 'react';
import { useApp, useT } from '../ctx.tsx';
import { useEdits } from '../edits.tsx';
import { Crumbs, Panel } from '../components/ui.tsx';
import { ExportButton, TaskLink, useStatusLabel } from '../components/planning.tsx';

export function Export(): ReactElement {
  const { data } = useApp();
  const t = useT();
  const { current, count, clear, togglePick } = useEdits();
  const label = useStatusLabel();
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navExport')]]} />
      <h1>{t('exportTitle')}</h1>
      <p className="lead">{t('exportLead')}</p>
      <p className="toolbar">
        <ExportButton />
        <button type="button" className="btn warn" onClick={clear} disabled={count === 0}>
          {t('clearChanges')}
        </button>
      </p>
      <section className="grid2">
        <Panel title={t('exportAnswers', { n: current.answers.length })}>
          {current.answers.length ? (
            <ul className="rows">
              {current.answers.map((a) => (
                <li key={a.question}>
                  <span className="grow">
                    <a href={`#/intrebare/${a.question}`}>{t('questionN', { n: a.question })}</a>: {a.answer}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{t('none')}</p>
          )}
        </Panel>
        <Panel title={t('exportPick', { n: current.pick.length })}>
          {current.pick.length ? (
            <ul className="rows">
              {current.pick.map((n) => (
                <li key={n}>
                  <span className="grow">
                    <TaskLink n={n} /> {data.p.task.get(n)?.title}
                  </span>
                  <button type="button" className="btn" onClick={() => togglePick(n)}>
                    {t('unpick')} <span className="sr-only">{t('taskN', { n })}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{t('none')}</p>
          )}
        </Panel>
        <Panel title={t('exportTasks', { n: current.tasks.length })}>
          {current.tasks.length ? (
            <ul className="rows">
              {current.tasks.map((x) => (
                <li key={x.task}>
                  <span className="grow">
                    <TaskLink n={x.task} /> → {data.p.milestone.get(x.milestone)?.name ?? x.milestone} ·{' '}
                    {label(x.status)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{t('none')}</p>
          )}
        </Panel>
        <Panel title={t('exportMilestones', { n: current.milestones.length })}>
          {current.milestones.length ? (
            <ul className="rows">
              {current.milestones.map((m) => (
                <li key={m.id}>
                  <span className="grow">
                    <b>{m.name}</b> {m.description}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="muted">{t('none')}</p>
          )}
        </Panel>
      </section>
      <Panel title={t('exportPreview')} id="export-file">
        <pre className="src" tabIndex={0}>
          {JSON.stringify(current, null, 2)}
        </pre>
        <p className="small">
          {t('exportThen')} <code translate="no">pnpm plan:apply &lt;file&gt;</code>
        </p>
      </Panel>
    </div>
  );
}
