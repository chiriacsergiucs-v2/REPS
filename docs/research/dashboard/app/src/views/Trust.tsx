// Trust: the plan and final check tables, VERIFY tags per document and the goal steps with their provenance.
import { type ReactElement } from 'react';
import { useApp, useLocale, useT } from '../ctx.tsx';
import type { Check, Step } from '../data.ts';
import { SourceAudit } from '../components/SourceAudit.tsx';
import { BarRow, Chip, Crumbs, Kpi, Linked, Panel, Table, formatNumber } from '../components/ui.tsx';

export function Trust(): ReactElement {
  const { data, lang } = useApp();
  const t = useT();
  const locale = useLocale();
  const n = (x: number) => formatNumber(locale, x);
  const known = (x: string) => data.byId.has(x);
  const { plan } = data;
  const v = plan.meta.verify;
  const maxV = Math.max(...Object.values(v));
  const phases = new Map<string, Step[]>();
  for (const s of plan.steps) phases.set(s.phase, [...(phases.get(s.phase) ?? []), s]);
  const cols = [
    { key: 'check', label: t('check'), render: (r: Check) => <Linked text={r.check} known={known} /> },
    {
      key: 'result',
      label: t('result'),
      render: (r: Check) => <Chip tone={/PASS/.test(r.result) ? 'ok' : 'warn'}>{r.result}</Chip>,
    },
    {
      key: 'detail',
      label: t('detail'),
      render: (r: Check) => (
        <span className="muted">
          <Linked text={r.detail} known={known} />
        </span>
      ),
    },
  ];
  const pass = (rows: Check[]) => rows.filter((r) => /PASS/.test(r.result)).length;
  const docLabel: Record<string, string> = {
    research: t('docResearch'),
    proposals: t('docProposals'),
    plan: t('docPlan'),
    traceability: t('docTrace'),
  };
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navTrust')]]} />
      <h1>{t('trustPageTitle')}</h1>
      <p className="lead">{t('trustLead')}</p>
      <section className="kpis">
        <Kpi value={`${pass(plan.checks.plan)} / ${plan.checks.plan.length}`} label={t('planChecks')} tone="pass" />
        <Kpi value={`${pass(plan.checks.final)} / ${plan.checks.final.length}`} label={t('finalChecks')} tone="pass" />
        <Kpi
          value={`${plan.steps.filter((s) => s.status === 'done').length} / ${plan.steps.length}`}
          label={t('goalSteps', { n: plan.steps.length })}
          tone="plain"
        />
        <Kpi value={n(Object.values(v).reduce((s, x) => s + x, 0))} label={t('verifyTag')} tone="warn" />
      </section>
      <section className="grid2">
        <Panel title={t('planChecks')}>
          <Table cols={cols} rows={plan.checks.plan} rowKey={(r) => r.check} />
        </Panel>
        <Panel title={t('finalChecks')}>
          <Table cols={cols} rows={plan.checks.final} rowKey={(r) => r.check} />
        </Panel>
      </section>
      <SourceAudit key={plan.meta.head} head={plan.meta.head} lang={lang} />
      <Panel title={t('verifyPerDoc')}>
        {Object.entries(v).map(([k, x]) => (
          <BarRow key={k} label={docLabel[k] ?? k} value={x} max={maxV} tone="warn" format={n} />
        ))}
        <p className="muted">{t('verifyExplain')}</p>
      </Panel>
      <Panel title={t('goalSteps', { n: plan.steps.length })}>
        {[...phases.entries()].map(([ph, steps]) => (
          <details key={ph} className="sec" open={ph.startsWith('0')}>
            <summary>
              {t('phase', { p: ph })} · {steps.length} {t('steps')}
            </summary>
            <div className="steps">
              {steps.map((s) => (
                <div key={s.id} className="step">
                  <b>{s.id}</b>
                  <div>
                    <div>{s.step}</div>
                    <div className="muted" style={{ marginTop: 4 }}>
                      <Chip tone={s.status === 'done' ? 'ok' : 'warn'}>{s.status}</Chip> {s.date ?? ''}
                      {s.commit ? <span style={{ fontFamily: 'var(--mono)' }}> · {s.commit}</span> : null}
                      {s.output ? (
                        <span>
                          {' '}
                          · <code>{s.output}</code>
                        </span>
                      ) : null}
                    </div>
                    {s.notes ? (
                      <div className="muted" style={{ marginTop: 4 }}>
                        <Linked text={s.notes.length > 400 ? `${s.notes.slice(0, 399)}…` : s.notes} known={known} />
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          </details>
        ))}
      </Panel>
    </div>
  );
}
