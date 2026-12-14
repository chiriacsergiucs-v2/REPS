// WS-19: the read-only verified-progress view. Everything shown comes from the build-time projection of the repository
// ledgers and the explicit PT→WP mapping (plan.progress); this view makes no request and has no control that writes
// or changes a status (WS-AC-19-05).
import type { ReactElement } from 'react';
import { Crumbs, Empty, Kpi } from '../components/ui.tsx';
import { useApp, useLocale, useT } from '../ctx.tsx';
import type { Lane, LedgerProjection, Progress as ProgressData, Ratio } from '../data.ts';
import { progressCopy, type ProgressKey } from '../progressCopy.ts';

const LANES: Lane[] = ['Not started', 'In progress', 'Partially done', 'Blocked', 'Done', 'Done unverified', 'Unknown'];
const REPO = 'https://github.com/chiriacsergiucs-v2/RitM';

function useText(): (key: ProgressKey, params?: Record<string, string | number>) => string {
  const { lang } = useApp();
  return (key, params) =>
    Object.entries(params ?? {}).reduce<string>(
      (text, [name, value]) => text.replace(`{${name}}`, String(value)),
      progressCopy[lang][key],
    );
}

function RatioKpi({ label, ratio, sub }: { label: string; ratio: Ratio; sub?: string }): ReactElement {
  const text = useText();
  const locale = useLocale();
  const value =
    ratio.value === null
      ? text('na')
      : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(ratio.value);
  const of = text('ofTotal', { n: ratio.numerator, d: ratio.denominator });
  return <Kpi value={value} label={label} sub={sub ? `${of}. ${sub}` : of} tone="plain" />;
}

function Board({ id, title, ledger }: { id: string; title: string; ledger: LedgerProjection }): ReactElement {
  const text = useText();
  return (
    <section aria-labelledby={`${id}-h`} className="progress-ledger">
      <h3 id={`${id}-h`}>{title}</h3>
      <ul className="progress-counts" aria-label={text('counts')}>
        {LANES.map((lane) => (
          <li key={lane}>
            {text(lane)}: <b>{ledger.counts[lane]}</b>
          </li>
        ))}
      </ul>
      <div className="progress-board">
        {LANES.map((lane) => {
          const records = ledger.records.filter((record) => record.lane === lane);
          const laneId = `${id}-${lane.toLowerCase().replace(/\s+/g, '-')}`;
          return (
            <section key={lane} className="progress-lane" aria-labelledby={laneId}>
              <h4 id={laneId}>
                {text(lane)} ({records.length})
              </h4>
              {records.length ? (
                <ul>
                  {records.map((record) => (
                    <li key={record.id} className="progress-card">
                      <span>
                        <code>{record.id}</code> {record.title}
                      </span>
                      {record.evidence && record.evidence !== '—' ? (
                        <details>
                          <summary>{text('showEvidence')}</summary>
                          <p>{record.evidence}</p>
                        </details>
                      ) : (
                        <span className="muted">{text('noEvidence')}</span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="muted">{text('none')}</p>
              )}
            </section>
          );
        })}
      </div>
    </section>
  );
}

export function ProgressView({ progress }: { progress: ProgressData }): ReactElement {
  const text = useText();
  const locale = useLocale();
  const { metrics } = progress;
  const percent = (ratio: Ratio) =>
    ratio.value === null
      ? text('na')
      : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(ratio.value);
  const completion = { verified: 'verified', 'not-complete': 'notCompleteState', unknown: 'unknown' } as const;
  const milestoneState = { complete: 'complete', incomplete: 'incomplete', unknown: 'unknown' } as const;
  return (
    <>
      <section aria-labelledby="progress-metrics">
        <h2 id="progress-metrics">{text('metrics')}</h2>
        <div className="kpis">
          <Kpi value={metrics.tasks} label={text('tasks')} tone="plain" />
          <RatioKpi label={text('mappingCoverage')} ratio={metrics.mappingCoverage} />
          <RatioKpi label={text('approvedMappings')} ratio={metrics.approvedMappings} />
          <RatioKpi label={text('sufficientEvidence')} ratio={metrics.sufficientEvidence} />
          <RatioKpi label={text('verifiedCompletion')} ratio={metrics.verifiedCompletion} sub={text('lowerBound')} />
          <Kpi value={metrics.unmapped} label={text('unmapped')} tone="plain" />
          <Kpi value={metrics.mappedUnknown} label={text('mappedUnknown')} tone="plain" />
          <Kpi value={metrics.notComplete} label={text('notComplete')} tone="plain" />
        </div>
      </section>

      <section aria-labelledby="progress-mapping">
        <h2 id="progress-mapping">{text('mappingHeading')}</h2>
        <p className="muted">{text('mappingRevision', { n: progress.mappingRevision })}</p>
        {progress.mappedTasks.length ? (
          <ul className="progress-cards">
            {progress.mappedTasks.map((task) => (
              <li key={task.id} className="progress-card">
                <a href={`#/${task.id}`}>
                  <code>{task.id}</code> {task.title}
                </a>
                <dl>
                  <dt>{text('package')}</dt>
                  <dd>
                    <code>{task.package}</code> · {text(task.packageStatus)}
                  </dd>
                  <dt>{text('source')}</dt>
                  <dd>
                    <a href={`${REPO}/blob/${task.source.revision}/${task.source.path}`}>
                      {task.source.path}@{task.source.revision.slice(0, 7)}
                    </a>
                    : “{task.source.quote}”
                  </dd>
                  <dt>{text('approval')}</dt>
                  <dd>{text(task.approval === 'owner-approved' ? 'approved' : 'pending')}</dd>
                  <dt>{text('evidence')}</dt>
                  <dd>{text(task.evidence)}</dd>
                  <dt>{text('completion')}</dt>
                  <dd>{text(completion[task.completion])}</dd>
                </dl>
              </li>
            ))}
          </ul>
        ) : (
          <p>{text('mappingEmpty')}</p>
        )}
      </section>

      <section aria-labelledby="progress-milestones">
        <h2 id="progress-milestones">{text('milestones')}</h2>
        <p className="muted">{text('milestonesLead')}</p>
        <ul className="progress-cards">
          {progress.milestones.map((milestone) => (
            <li key={milestone.id} className="progress-card">
              <a href={`#/${milestone.id}`}>
                <code>{milestone.id}</code> {milestone.name}
              </a>
              <dl>
                <dt>{text('verifiedCompletion')}</dt>
                <dd>
                  {percent(milestone.verified)} ·{' '}
                  {text('ofTotal', { n: milestone.verified.numerator, d: milestone.verified.denominator })}
                </dd>
                <dt>{text('gates')}</dt>
                <dd>{milestone.gates.length ? milestone.gates.join(', ') : text('none')}</dd>
                <dt>{text('exitEvidence')}</dt>
                <dd>{milestone.exitEvidence ?? text('noExitEvidence')}</dd>
                <dt>{text('state')}</dt>
                <dd>{text(milestoneState[milestone.state])}</dd>
              </dl>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="progress-board">
        <h2 id="progress-board">{text('board')}</h2>
        <p className="muted">{text('boardLead')}</p>
        <Board id="board-app" title={text('appLedger')} ledger={progress.ledgers.app} />
        <Board id="board-workspace" title={text('workspaceLedger')} ledger={progress.ledgers.workspace} />
        <Board id="board-delivery" title={text('deliveryLedger')} ledger={progress.ledgers.delivery} />
      </section>
    </>
  );
}

export function Progress(): ReactElement {
  const { data } = useApp();
  const t = useT();
  const text = useText();
  const progress = data.plan.progress;
  return (
    <>
      <Crumbs items={[[t('navWorkspace'), '#/workspace'], [text('title')]]} />
      <h1>{text('title')}</h1>
      <p className="lead">{text('lead')}</p>
      {progress ? <ProgressView progress={progress} /> : <Empty>{text('unknown')}</Empty>}
    </>
  );
}
