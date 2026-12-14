// Start: the five steps of the plan's own execution path (docs/research/ritm-execution-traceability.md, "Running the
// plan"), each with its live status from the data. Read-only: it starts nothing and approves nothing.
import { type ReactElement } from 'react';
import { Bar, Chip, Crumbs, Kicker, Linked, Panel } from '../components/ui.tsx';
import { useApp, useLocale } from '../ctx.tsx';
import { formatNumber } from '../components/ui.tsx';
import type { Entry, Task } from '../data.ts';
import { to } from '../router.ts';
import { progressCopy } from '../progressCopy.ts';
import { startCopy, type StartKey } from '../startCopy.ts';
import { useDecisions } from './decisions-store.ts';

const FIRST_ORDERS = ['0', '1', '2', '3', '4', '5'];
const ADR_SHEETS = ['PA-005', 'PA-001', 'PA-008'];
const PLAN_ORDER = ['PT-046', 'PT-048', 'PT-047', 'PT-050'];

/** A task that names no ADR, owner item, open question or other task, and serves a selected or mixed entry. */
function startable(tasks: Task[], entries: Map<string, Entry>): Task[] {
  return tasks.filter((t) => {
    const e = t.entry ? entries.get(t.entry) : undefined;
    const dep = t.fields.Dependencies ?? '';
    return (
      e !== undefined &&
      (e.scopeClass === 'selected' || e.scopeClass === 'mixed') &&
      t.depsPa.length === 0 &&
      t.depsPt.length === 0 &&
      t.owner.length === 0 &&
      t.po.length === 0 &&
      !/owner|scope decision|selection/i.test(dep)
    );
  });
}

function StepPanel({
  title,
  text,
  status,
  children,
}: {
  title: string;
  text: string;
  status: ReactElement | string;
  children?: ReactElement | null;
}): ReactElement {
  return (
    <Panel title={title}>
      <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text-2)', textWrap: 'pretty' }}>{text}</p>
      <div className="muted">{status}</div>
      {children}
    </Panel>
  );
}

export function Start(): ReactElement {
  const { data, lang } = useApp();
  const locale = useLocale();
  const c = startCopy[lang];
  const text = (key: StartKey, params?: Record<string, string | number>): string =>
    Object.entries(params ?? {}).reduce<string>((s, [k, v]) => s.replace(`{${k}}`, String(v)), c[key]);
  const n = (x: number) => formatNumber(locale, x);
  const [decisions] = useDecisions();
  const { plan } = data;
  const known = (id: string) => data.byId.has(id);
  const decided = FIRST_ORDERS.filter((o) => decisions[`order:${o}`]?.d).length;
  const approved = plan.progress?.metrics.approvedMappings ?? {
    numerator: 0,
    denominator: plan.tasks.length,
    value: null,
  };
  // The plan's own order: PT-048 before PT-047 (same file); any other task follows by id.
  const rank = (id: string) => (PLAN_ORDER.indexOf(id) === -1 ? PLAN_ORDER.length : PLAN_ORDER.indexOf(id));
  const four = startable(plan.tasks, data.entry).sort((a, b) => rank(a.id) - rank(b.id) || a.id.localeCompare(b.id));
  const mapped = new Map((plan.progress?.mappedTasks ?? []).map((m) => [m.id, m]));
  const pm1 = plan.milestones[0];
  const pm1Entries = pm1 ? pm1.entryIds.map((id) => data.entry.get(id)).filter((e): e is Entry => Boolean(e)) : [];
  const pm1Tasks = pm1 ? (data.tasksOf.get(pm1.id) ?? []) : [];
  const pm1Effort = pm1Tasks.reduce((s, x) => s + (x.effort ?? 0), 0);
  return (
    <div className="story">
      <Crumbs items={[[lang === 'ro' ? 'Acasă' : 'Home', '#/'], ['Start']]} />
      <h1>{c.title}</h1>
      <p className="lead">{c.lead}</p>
      <p className="muted">{c.source}</p>

      <StepPanel
        title={c.s1Title}
        text={c.s1Text}
        status={
          <>
            {text('s1Status', { n: decided, d: FIRST_ORDERS.length })}
            <Bar value={decided} max={FIRST_ORDERS.length} tone="warn" label={`${decided} / ${FIRST_ORDERS.length}`} />
          </>
        }
      >
        <div className="chips">
          {FIRST_ORDERS.map((o) => (
            <a key={o} className={decisions[`order:${o}`]?.d ? 'chip ok' : 'chip warn'} href={to(`/decizii/${o}`)}>
              #{o}
            </a>
          ))}
        </div>
      </StepPanel>

      <StepPanel
        title={c.s2Title}
        text={c.s2Text}
        status={
          <>
            {text('s2Status', { n: approved.numerator, d: approved.denominator })}
            <Bar
              value={approved.numerator}
              max={approved.denominator}
              label={`${approved.numerator} / ${approved.denominator}`}
            />
          </>
        }
      >
        <a href={to('/workspace/progress')}>{c.progressLink} →</a>
      </StepPanel>

      <Panel title={c.s3Title}>
        <p style={{ fontSize: 14, lineHeight: 1.6, color: 'var(--text-2)', textWrap: 'pretty' }}>{c.s3Text}</p>
        {four.length ? (
          <div className="cards">
            {four.map((t) => {
              const m = mapped.get(t.id);
              return (
                <a key={t.id} className="card" href={to(`/${t.id}`)}>
                  <Kicker>
                    <span translate="no">{t.id}</span> · {t.milestone}
                  </Kicker>
                  <h3>{t.title}</h3>
                  <div className="chips">
                    <Chip tone="ok">{c.startableNote}</Chip>
                    {m ? (
                      <>
                        <Chip>
                          {c.package} {m.package}
                        </Chip>
                        <Chip tone={m.approval === 'owner-approved' ? 'ok' : 'warn'}>
                          {m.approval === 'owner-approved' ? c.approved : c.notApproved}
                        </Chip>
                        <Chip>{progressCopy[lang][m.packageStatus]}</Chip>
                      </>
                    ) : null}
                  </div>
                </a>
              );
            })}
          </div>
        ) : (
          <p className="muted">{c.s3None}</p>
        )}
      </Panel>

      <StepPanel title={c.s4Title} text={c.s4Text} status={c.locked}>
        <div className="cards">
          {ADR_SHEETS.map((id) => {
            const p = plan.adrCandidates.find((x) => x.id === id);
            return p ? (
              <a key={id} className="card" href={to(`/${id}`)}>
                <Kicker>
                  <span translate="no">{id}</span>
                </Kicker>
                <p className="clamp">
                  <Linked text={p.question} known={known} />
                </p>
                <div className="meta">{text('s4Status', { n: p.entries.length })}</div>
              </a>
            ) : null;
          })}
        </div>
      </StepPanel>

      <StepPanel
        title={c.s5Title}
        text={c.s5Text}
        status={pm1 ? text('s5Status', { e: n(pm1Entries.length), t: n(pm1Tasks.length), f: n(pm1Effort) }) : ''}
      >
        {pm1 ? (
          <a href={to(`/${pm1.id}`)}>
            {pm1.id} · {pm1.name} →
          </a>
        ) : null}
      </StepPanel>

      <Panel title={c.ruleTitle}>
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14, lineHeight: 1.7, color: 'var(--text-2)' }}>
          {(['r1', 'r2', 'r3', 'r4', 'r5'] as const).map((k) => (
            <li key={k}>{c[k]}</li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
