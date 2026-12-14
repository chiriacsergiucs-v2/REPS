// Home: the story in six steps, what the owner decides, how much is approved, the milestones, trust and a glossary.
import { type ReactElement } from 'react';
import { useApp, useLocale, useT } from '../ctx.tsx';
import { to } from '../router.ts';
import {
  Bar,
  BarRow,
  Chip,
  Kicker,
  Panel,
  ScopeChip,
  formatDate,
  formatNumber,
  type BarTone,
} from '../components/ui.tsx';
import { useDecisions } from './decisions-store.ts';
import type { ScopeClass } from '../data.ts';

const SCOPES: ScopeClass[] = ['selected', 'mixed', 'nearest selected', 'not selected', 'not in register'];
const TONE: Record<ScopeClass, BarTone | undefined> = {
  selected: 'pass',
  mixed: 'mix',
  'nearest selected': 'warn',
  'not selected': undefined,
  'not in register': 'acc',
};

export function Home(): ReactElement {
  const { data } = useApp();
  const t = useT();
  const locale = useLocale();
  const n = (x: number) => formatNumber(locale, x);
  const { plan } = data;
  const c = plan.meta.counts;
  const [decisions] = useDecisions();
  const decided = plan.sheet.order.filter((o) => decisions[`order:${o.order}`]?.d).length;
  const total = plan.sheet.order.length;
  const first = plan.sheet.order.find((o) => !decisions[`order:${o.order}`]?.d) ?? plan.sheet.order[0];
  const scopeCount = Object.fromEntries(
    SCOPES.map((s) => [s, plan.entries.filter((e) => e.scopeClass === s).length]),
  ) as Record<ScopeClass, number>;
  const maxEffort = Math.max(...plan.milestones.map((m) => m.effort));
  const checks = [...plan.checks.plan, ...plan.checks.final];
  const passed = checks.filter((x) => /PASS/.test(x.result)).length;
  const verifyTotal = Object.values(plan.meta.verify).reduce((s, x) => s + x, 0);
  const areas = new Set(plan.catalogue.map((x) => x.area)).size;
  const shorts = plan.apps.map((a) => a.short);
  const appsSub = `${shorts.slice(0, 4).join(', ')} ${t('andMore', { n: shorts.length - 4 })}`;
  const scopeRows = plan.sheet.order.filter((o) => /scope/i.test(o.kind)).length;
  const chain: [number, string, string, string][] = [
    [c.apps ?? 0, t('chainApps'), appsSub, '/competitori'],
    [c.raw ?? 0, t('chainRaw'), t('chainRawSub'), '/competitori?tab=raw'],
    [c.catalogue ?? 0, t('chainCat'), t('chainCatSub', { areas }), '/competitori?tab=features'],
    [
      c.entries ?? 0,
      t('chainEntries'),
      t('chainEntriesSub', { cat: c.catalogue ?? 0, beyond: (c.entries ?? 0) - (c.catalogue ?? 0) }),
      '/propuneri',
    ],
    [c.milestones ?? 0, t('chainMilestones'), t('chainMilestonesSub'), '/drum'],
    [c.tasks ?? 0, t('chainTasks'), t('chainTasksSub'), '/drum?tab=tasks'],
  ];
  return (
    <div className="story">
      <section className="hero">
        <div className="story">
          <Kicker>{t('homeKicker', { date: formatDate(locale, plan.meta.generatedAt) })}</Kicker>
          <h1>{t('homeTitle')}</h1>
          <p className="lead">
            {t('homeLead', { apps: c.apps ?? 0, milestones: c.milestones ?? 0, tasks: n(c.tasks ?? 0) })}
          </p>
          <div className="actions">
            <a className="btn pri" href={to('/decizii')}>
              {t('startDecisions', { n: total })}
            </a>
            <a className="btn" href={to('/drum')}>
              {t('seeRoadmap', { n: c.milestones ?? 0 })}
            </a>
            <a className="btn" href={to('/start')}>
              {t('startHome')}
            </a>
          </div>
        </div>
        <Panel title={t('youDecide')}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
            <b className="big" style={{ color: 'var(--warn)', fontSize: 40 }}>
              {decided} / {total}
            </b>
            <span className="muted">{t('recorded')}</span>
          </div>
          <Bar value={decided} max={total} tone="warn" label={`${decided} / ${total}`} />
          {first ? (
            <p style={{ fontSize: 13, color: 'var(--text-2)' }}>
              {t('firstDecision')}:{' '}
              <a href={to(`/decizii/${first.order}`)}>
                {first.decision.length > 120 ? `${first.decision.slice(0, 119)}…` : first.decision}
              </a>
              . {t('unblocks', { entries: first.entries })}.
            </p>
          ) : null}
          <div className="chips">
            <Chip tone="warn">{t(scopeRows === 1 ? 'scopeDecision' : 'scopeDecisions', { n: scopeRows })}</Chip>
            <Chip>{t('adrQuestions', { n: c.pa ?? 0 })}</Chip>
            <Chip>{t('openQuestions', { n: c.questions ?? 0 })}</Chip>
          </div>
        </Panel>
      </section>

      <section className="chain" aria-label="chain">
        {chain.map(([num, title, sub, href], i) => (
          <a
            key={href}
            href={to(href.split('?')[0] ?? '/', Object.fromEntries(new URLSearchParams(href.split('?')[1] ?? '')))}
            style={i === chain.length - 1 ? { borderColor: 'var(--line-strong)' } : undefined}
          >
            <b>{n(num)}</b>
            <span className="t">{title}</span>
            <span className="s">{sub}</span>
          </a>
        ))}
      </section>

      <section className="grid3">
        <Panel title={t('howMuchApproved')}>
          {SCOPES.map((s) => (
            <BarRow
              key={s}
              label={<ScopeChip scope={s} />}
              value={scopeCount[s]}
              max={plan.entries.length}
              tone={TONE[s]}
              format={n}
            />
          ))}
          <p className="muted">{t('approvedNote')}</p>
        </Panel>
        <Panel title={t('tenMilestones', { n: plan.milestones.length })}>
          {plan.milestones.map((m, i) => (
            <div
              key={m.id}
              style={{ display: 'grid', gridTemplateColumns: '1fr 90px', gap: 8, alignItems: 'center', fontSize: 13 }}
            >
              <a href={to(`/${m.id}`)} style={{ color: 'var(--text-2)' }}>
                {i + 1} · {m.name}
              </a>
              <Bar value={m.effort} max={maxEffort} label={`${m.id}: ${n(m.effort)}`} />
            </div>
          ))}
          <p className="muted">{t('effortNote')}</p>
        </Panel>
        <Panel title={t('trustTitle')}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'baseline' }}>
            <b className="big" style={{ color: 'var(--pass)' }}>
              {passed} / {checks.length}
            </b>
            <span className="muted">{t('checksPassed')}</span>
          </div>
          <p style={{ fontSize: 13, color: 'var(--text-2)' }}>{t('verifyNote', { n: n(verifyTotal) })}</p>
          <p className="muted">{t('traceNote')}</p>
          <a href={to('/incredere')}>{t('navTrust')} →</a>
        </Panel>
      </section>

      <Panel title={t('glossary')}>
        <div className="gloss">
          {(['gProposal', 'gMilestone', 'gTask', 'gDecision', 'gAdr', 'gRegister'] as const).map((k) => (
            <div key={k}>
              <b>{t(k)}</b>
              <br />
              <span>{t(`${k}Text`)}</span>
            </div>
          ))}
        </div>
      </Panel>
    </div>
  );
}
