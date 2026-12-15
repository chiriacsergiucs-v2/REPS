// Legal: the legal and privacy items (warnings, never blockers), the last findings of the on-demand legal check and how
// to run it; and one legal item's page with the tasks that touch it.
import type { ReactElement } from 'react';
import { useApp, useT } from '../ctx.tsx';
import { LEGAL_STATUSES, isLegalWarning } from '../data.ts';
import { replaceParams, to } from '../router.ts';
import { Crumbs, Empty, Panel } from '../components/ui.tsx';
import {
  LegalChip,
  LegalLink,
  NothingHere,
  OldIds,
  SourceFiles,
  StatusChip,
  TaskLink,
} from '../components/planning.tsx';

type Finding = {
  legal: number | null;
  title: string;
  detail: string;
  probe: string;
  file: string;
  task: number | null;
};

const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const num = (v: unknown): number | null =>
  typeof v === 'number' && Number.isInteger(v) ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : null;

/** planning/legal-findings.json as `pnpm legal:check` writes it ({ranOn, findings: [{probe, legal, title, detail,
 * file?, task}]}), read leniently: a missing or unknown field is left empty. */
export function readFindings(raw: unknown): { date: string; findings: Finding[] } | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const list = Array.isArray(o.findings) ? (o.findings as unknown[]) : [];
  return {
    date: str(o.ranOn),
    findings: list
      .filter((f): f is Record<string, unknown> => !!f && typeof f === 'object')
      .map((f) => ({
        legal: num(f.legal),
        title: str(f.title),
        detail: str(f.detail),
        probe: str(f.probe),
        file: str(f.file),
        task: num(f.task),
      })),
  };
}

function Findings(): ReactElement {
  const { data } = useApp();
  const t = useT();
  const found = readFindings(data.planning.legalFindings);
  if (!found) return <p className="muted">{t('noFindings')}</p>;
  return (
    <div>
      {found.date ? (
        <p className="small">
          {t('findingsDate')}: <time dateTime={found.date}>{found.date}</time>
        </p>
      ) : null}
      {found.findings.length ? (
        <ul className="rows">
          {found.findings.map((f, i) => {
            const item = f.legal === null ? undefined : data.p.legal.get(f.legal);
            return (
              <li key={i}>
                <span className="grow">
                  {f.title}
                  {f.detail ? <span className="muted"> · {f.detail}</span> : null}
                  {f.file ? (
                    <span className="small">
                      {' '}
                      · <code translate="no">{f.file}</code>
                    </span>
                  ) : null}
                </span>
                {item ? <LegalLink item={item} /> : null}
                {f.task !== null ? <TaskLink n={f.task} /> : null}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="muted">{t('none')}</p>
      )}
    </div>
  );
}

export function Legal({ params }: { params: URLSearchParams }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const status = params.get('stare') ?? '';
  const shown = data.planning.legal.filter((l) => !status || l.status === status);
  const warnings = data.planning.legal.filter(isLegalWarning).length;
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navLegal')]]} />
      <h1>{t('legalTitle')}</h1>
      <p className="lead">{t('legalLead', { n: data.planning.legal.length, warnings })}</p>
      <section className="grid2">
        <Panel title={t('runLegalCheck')}>
          <p>
            {t('runLegalCheckText')} <code translate="no">pnpm legal:check</code>
          </p>
          <p className="small">{t('runLegalCheckWhat')}</p>
        </Panel>
        <Panel title={t('lastFindings')}>
          <Findings />
        </Panel>
      </section>
      <div className="filters" role="group" aria-label={t('filters')}>
        <label>
          {t('status')}
          <select value={status} onChange={(e) => replaceParams({ stare: e.target.value })}>
            <option value="">{t('all')}</option>
            {LEGAL_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s === 'open'
                  ? t('lgOpen')
                  : s === 'recorded'
                    ? t('lgRecorded')
                    : s === 'needs review'
                      ? t('lgReview')
                      : t('lgFixed')}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Panel title={t('legalItems', { n: shown.length })}>
        {shown.length ? (
          <ul className="rows">
            {shown.map((l) => (
              <li key={l.number}>
                <span className="grow">
                  <LegalLink item={l} />
                </span>
                <LegalChip item={l} />
                <span className="small">
                  {t('touchedBy', { n: (data.p.tasksTouchingLegal.get(l.number) ?? []).length })}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <Empty>{t('noMatch')}</Empty>
        )}
      </Panel>
    </div>
  );
}

export function LegalDetail({ n }: { n: number }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const item = data.p.legal.get(n);
  if (!item) return <NothingHere />;
  const tasks = data.p.tasksTouchingLegal.get(n) ?? [];
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navLegal'), to('/legal')], [t('legalN', { n })]]} />
      <h1>
        {t('legalN', { n })} · {item.title}
      </h1>
      <p className="chips">
        <LegalChip item={item} />
      </p>
      <OldIds was={item.was} />
      {item.excerpt ? <p className="lead">{item.excerpt}</p> : null}
      <p className="warnbox">{t('legalNeverBlocks')}</p>
      <Panel title={t('touchedByTitle', { n: tasks.length })}>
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
          <p className="muted">{t('none')}</p>
        )}
      </Panel>
      <SourceFiles files={item.sourceFiles} />
    </div>
  );
}
