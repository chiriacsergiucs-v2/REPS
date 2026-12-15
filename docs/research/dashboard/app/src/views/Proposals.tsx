// Proposals: filterable cards with the plain explanation first; the proposal page; the task page.
import { useState, type ReactElement } from 'react';
import { WpRequestPanel } from '../components/WpRequestPanel.tsx';
import { useApp, useLocale, useT } from '../ctx.tsx';
import { band, needsFirst, type Entry, type NeedsAdr, type ScopeClass, type Task } from '../data.ts';
import { replaceParams, to } from '../router.ts';
import {
  AdrChip,
  Chip,
  Crumbs,
  EffortChip,
  Empty,
  Field,
  IdLinks,
  Kicker,
  Kpi,
  Linked,
  Panel,
  Para,
  RegisterChip,
  ScopeChip,
  Table,
  formatNumber,
} from '../components/ui.tsx';

const SCOPES: ScopeClass[] = ['selected', 'mixed', 'nearest selected', 'not selected', 'not in register'];
const REGISTERS = ['in register', 'partly covered', 'new'];
const ADRS: NeedsAdr[] = ['creates', 'cites', 'no'];
const BANDS = ['S', 'M', 'L', 'XL'];

/** A proposal card; `Heading` follows the page outline: h2 directly under the page h1, h3 inside a titled panel. */
export function ProposalCard({ e, Heading = 'h3' }: { e: Entry; Heading?: 'h2' | 'h3' }): ReactElement {
  const t = useT();
  return (
    <a className="card" href={to(`/${e.id}`)}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'flex-start' }}>
        <Heading>{e.name}</Heading>
        <ScopeChip scope={e.scopeClass} />
      </div>
      <p className="clamp">{e.bullets['Plain explanation'] ?? ''}</p>
      <div className="meta">
        <span className="id" translate="no">
          {e.id}
        </span>
        <EffortChip effort={e.effort} />
        <span>
          {e.tasks.length} {t('tasks')}
        </span>
        <span>{e.domain}</span>
        {e.milestone ? <span translate="no">{e.milestone}</span> : null}
      </div>
    </a>
  );
}

export function Proposals({ params }: { params: URLSearchParams }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const locale = useLocale();
  const n = (x: number) => formatNumber(locale, x);
  const f = (k: string) => params.get(k) ?? '';
  const state = {
    scope: f('scope'),
    reg: f('reg'),
    adr: f('adr'),
    pm: f('pm'),
    domain: f('domain'),
    band: f('band'),
    q: f('q'),
    sort: f('sort') || 'id',
  };
  const set = (patch: Record<string, string>) => replaceParams({ ...state, ...patch });
  const [limit, setLimit] = useState(48);
  const domains = [...new Set(data.plan.entries.map((e) => e.domain))].sort();
  const q = state.q.toLowerCase();
  const rows = data.plan.entries.filter(
    (e) =>
      (!state.scope || e.scopeClass === state.scope) &&
      (!state.reg || e.registerStatus === state.reg) &&
      (!state.adr || e.needsAdr === state.adr) &&
      (!state.pm || e.milestone === state.pm) &&
      (!state.domain || e.domain === state.domain) &&
      (!state.band || band(e.effort) === state.band) &&
      (!q ||
        `${e.id} ${e.name} ${e.domain} ${e.bullets['Plain explanation'] ?? ''} ${e.registerIds.join(' ')} ${e.catalogue ?? ''}`
          .toLowerCase()
          .includes(q)),
  );
  const sorted = rows.slice().sort((a, b) => {
    if (state.sort === 'effort') return (b.effort ?? 0) - (a.effort ?? 0);
    if (state.sort === 'tasks') return b.tasks.length - a.tasks.length;
    if (state.sort === 'milestone')
      return (a.milestone ?? '').localeCompare(b.milestone ?? '') || a.id.localeCompare(b.id);
    return a.id.localeCompare(b.id, undefined, { numeric: true });
  });
  const effort = rows.reduce((s, e) => s + (e.effort ?? 0), 0);
  const tasks = rows.reduce((s, e) => s + e.tasks.length, 0);
  const scopeLabel: Record<ScopeClass, string> = {
    selected: t('scopeSelected'),
    mixed: t('scopeMixed'),
    'nearest selected': t('scopeNearest'),
    'not selected': t('scopeNot'),
    'not in register': t('scopeNew'),
  };
  const regLabel: Record<string, string> = {
    'in register': t('regIn'),
    'partly covered': t('regPartly'),
    new: t('regNew'),
  };
  const adrLabel: Record<NeedsAdr, string> = { creates: t('adrCreates'), cites: t('adrCites'), no: t('adrNo') };
  const select = (id: string, label: string, options: [string, string][], value: string) => (
    <label>
      {label}
      <select value={value} onChange={(e) => set({ [id]: e.target.value })}>
        <option value="">{t('all')}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navProposals')]]} />
      <h1>{t('propTitle', { n: data.plan.entries.length })}</h1>
      <p className="lead">
        {t('propLead', {
          cat: data.plan.catalogue.length,
          beyond: data.plan.entries.length - data.plan.catalogue.length,
        })}
      </p>
      <Panel>
        <div className="filters">
          {select(
            'scope',
            t('fScope'),
            SCOPES.map((s) => [s, scopeLabel[s]]),
            state.scope,
          )}
          {select(
            'reg',
            t('fRegister'),
            REGISTERS.map((r) => [r, regLabel[r] ?? r]),
            state.reg,
          )}
          {select(
            'adr',
            t('fAdr'),
            ADRS.map((a) => [a, adrLabel[a]]),
            state.adr,
          )}
          {select(
            'pm',
            t('fMilestone'),
            data.plan.milestones.map((m) => [m.id, `${m.id} ${m.name}`]),
            state.pm,
          )}
          {select(
            'domain',
            t('fDomain'),
            domains.map((d) => [d, d]),
            state.domain,
          )}
          {select(
            'band',
            t('fBand'),
            BANDS.map((b) => [b, b]),
            state.band,
          )}
          {select(
            'sort',
            t('sortBy'),
            [
              ['id', t('sortId')],
              ['effort', t('sortEffort')],
              ['tasks', t('sortTasks')],
              ['milestone', t('sortMilestone')],
            ],
            state.sort,
          )}
          <label>
            {t('search')}
            <input
              type="search"
              name="q"
              placeholder={t('search')}
              value={state.q}
              autoComplete="off"
              onChange={(e) => set({ q: e.target.value })}
            />
          </label>
          <button type="button" className="btn" onClick={() => replaceParams({})}>
            {t('clear')}
          </button>
        </div>
        <p className="muted">
          {t('showing', { shown: n(rows.length), total: n(data.plan.entries.length) })} · {t('effort')} {n(effort)} ·{' '}
          {n(tasks)} {t('tasks')}
        </p>
      </Panel>
      {sorted.length ? (
        <div className="cards">
          {sorted.slice(0, limit).map((e) => (
            <ProposalCard key={e.id} e={e} Heading="h2" />
          ))}
        </div>
      ) : (
        <Empty>{t('noMatch')}</Empty>
      )}
      {sorted.length > limit ? (
        <div className="pager">
          <button type="button" className="btn" onClick={() => setLimit(10000)}>
            {t('showAll', { n: sorted.length })}
          </button>
        </div>
      ) : null}
    </div>
  );
}

function Prose({ text, known }: { text: string | undefined; known: (id: string) => boolean }): ReactElement {
  return text ? <Para text={text} known={known} /> : <span className="muted">–</span>;
}

export function EntryDetail({ id }: { id: string }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const locale = useLocale();
  const e = data.entry.get(id);
  if (!e) return <Empty>{t('notFound')}</Empty>;
  const known = (x: string) => data.byId.has(x);
  const n = (x: number) => formatNumber(locale, x);
  const b = e.bullets;
  const tasks = e.tasks.map((x) => data.task.get(x)).filter((x): x is Task => Boolean(x));
  const pas = data.plan.adrCandidates.filter((p) => p.entries.includes(id));
  const pos = data.plan.questions.filter((q) => q.refs.pf.includes(id) || q.why.includes(id));
  const eds = data.plan.earlyDecisions.filter((d) => d.entries.includes(id));
  const prks = data.plan.risks.filter((r) => `${r.risk} ${r.cause} ${r.effect} ${r.mitigation}`.includes(id));
  const cat = e.catalogue ? data.catalogue.get(e.catalogue) : undefined;
  const sheet = data.sheetEntry.get(id);
  const mx = data.matrixA.get(id);
  const ms = e.milestone ? data.milestone.get(e.milestone) : undefined;
  const num = Number(id.slice(3));
  const prev = num > 1 ? `PF-${String(num - 1).padStart(3, '0')}` : null;
  const next = num < data.plan.entries.length ? `PF-${String(num + 1).padStart(3, '0')}` : null;
  const lines = (mx?.source.match(/\d+/g) ?? []).filter((x) => Number(x) > 20);
  const taskCols = [
    {
      key: 'id',
      label: 'Id',
      render: (r: Task) => (
        <a className="id" href={to(`/${r.id}`)}>
          {r.id}
        </a>
      ),
    },
    {
      key: 'story',
      label: t('story'),
      render: (r: Task) => (
        <a href={to(`/${r.id}`)} style={{ color: 'var(--text)' }}>
          {r.story || r.title}
        </a>
      ),
    },
    { key: 'effort', label: t('effort'), num: true, render: (r: Task) => r.effort },
    { key: 'waits', label: t('waitsFor'), render: (r: Task) => <IdLinks ids={[...r.depsPa, ...r.depsPt]} /> },
  ];
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navProposals'), '#/propuneri'], [id]]} />
      <div
        style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', justifyContent: 'space-between' }}
      >
        <div className="story" style={{ gap: 10 }}>
          <Kicker>
            <span translate="no">{id}</span> · {e.domain}
          </Kicker>
          <h1>{e.name}</h1>
          <div className="chips">
            <ScopeChip scope={e.scopeClass} />
            <RegisterChip status={e.registerStatus} />
            <AdrChip value={e.needsAdr} />
            {e.verify ? <Chip tone="warn">{t('verifyCount', { n: e.verify })}</Chip> : null}
          </div>
        </div>
        <div className="pager">
          {prev ? <a href={to(`/${prev}`)}>← {prev}</a> : null}
          {next ? <a href={to(`/${next}`)}>{next} →</a> : null}
        </div>
      </div>
      <section className="kpis">
        <Kpi value={band(e.effort)} label={t('effortBand')} sub={`${e.effort ?? '–'} · ${t('effortScale')}`} />
        <Kpi
          value={ms ? String(data.plan.milestones.indexOf(ms) + 1) : '–'}
          label={t('milestone')}
          sub={ms?.name}
          href={ms ? to(`/${ms.id}`) : undefined}
          tone="plain"
        />
        <Kpi
          value={e.layer ?? '–'}
          label={t('layer')}
          sub={t('layerSub', { hard: e.hard.length, by: e.neededBy.length })}
          tone="plain"
        />
        <Kpi
          value={tasks.length}
          label={t('tasks')}
          sub={`${t('effort')} ${n(tasks.reduce((s, x) => s + (x.effort ?? 0), 0))}`}
          href="#tasks"
          tone="plain"
        />
      </section>
      <Panel title={t('plain')}>
        <Prose text={b['Plain explanation']} known={known} />
      </Panel>
      <section className="grid2">
        <Panel title={t('whereFrom')}>
          <Field label={t('competitorFeature')}>
            {cat ? (
              <span>
                <a href={to(`/${cat.id}`)}>
                  <span className="id">{cat.id}</span> {cat.name}
                </a>{' '}
                <span className="muted">· {cat.apps}</span>
              </span>
            ) : (
              <span className="muted">{t('beyond')}</span>
            )}
          </Field>
          {b.Evidence ? (
            <Field label={t('evidence')}>
              <Linked text={b.Evidence} known={known} />
            </Field>
          ) : null}
          <Field label={t('registerRow')}>
            {e.registerIds.map((x) => (
              <code key={x}>{x}</code>
            ))}{' '}
            <RegisterChip status={e.registerStatus} />
          </Field>
          <Field label={t('scopeReading')}>
            <Linked text={e.scope} known={known} />
          </Field>
          <Field label={t('basis')}>
            <Linked text={e.basis} known={known} />
          </Field>
          <Field label={t('inCodeToday')}>
            <Linked text={e.implemented} known={known} />
          </Field>
          <Field label={t('researchLines')}>
            {lines.length ? (
              <span className="chips">
                {lines.map((l) => (
                  <a key={l} className="chip" href={to(`/linie/${l}`)}>
                    {l}
                  </a>
                ))}
              </span>
            ) : (
              <span className="muted">{t('none')}</span>
            )}
          </Field>
        </Panel>
        <Panel title={t('decisionsWaiting')}>
          <Field label={t('fAdr')}>
            <Linked text={b['Needs ADR'] ?? ''} known={known} />
          </Field>
          <Field label={t('adrTitle', { n: pas.length })}>
            {pas.length ? (
              pas.map((p) => (
                <div key={p.id}>
                  <a className="id" href={to(`/${p.id}`)}>
                    {p.id}
                  </a>{' '}
                  {p.question.length > 140 ? `${p.question.slice(0, 139)}…` : p.question}
                </div>
              ))
            ) : (
              <span className="muted">{t('none')}</span>
            )}
          </Field>
          <Field label={t('openTitle', { n: pos.length })}>
            {pos.length ? (
              pos.map((p) => (
                <div key={p.id}>
                  <a className="id" href={to(`/${p.id}`)}>
                    {p.id}
                  </a>{' '}
                  {p.question.length > 140 ? `${p.question.slice(0, 139)}…` : p.question}
                </div>
              ))
            ) : (
              <span className="muted">{t('none')}</span>
            )}
          </Field>
          <Field label={t('earlyDecisions')}>
            <IdLinks ids={eds.map((d) => d.id)} />
          </Field>
          <Field label={t('risks')}>
            <IdLinks ids={prks.map((r) => r.id)} />
          </Field>
          {sheet ? (
            <Field label={t('needsFirst')}>
              <IdLinks ids={needsFirst(sheet.needsFirst)} tone="warn" />
            </Field>
          ) : null}
        </Panel>
      </section>
      <section className="grid2">
        <Panel title={t('dependencies')}>
          <Field label={t('needsFirst')}>
            <IdLinks ids={e.hard} />
          </Field>
          <Field label={t('neededBy')}>
            <IdLinks ids={e.neededBy} tone="acc" />
          </Field>
          <Field label={t('soft')}>
            <IdLinks ids={e.soft} tone="dim" />
          </Field>
          {e.reasons ? (
            <Field label={t('detail')}>
              <Linked text={e.reasons} known={known} />
            </Field>
          ) : null}
          <Prose text={b.Dependencies} known={known} />
        </Panel>
        <Panel title={t('conflicts')}>
          <Prose text={b.Conflicts} known={known} />
        </Panel>
      </section>
      <Panel title={t('tasksOf', { n: tasks.length })} id="tasks">
        <Table cols={taskCols} rows={tasks} rowKey={(r) => r.id} />
        {mx ? (
          <div className="grid2">
            <Field label={t('testsNamed')}>
              <span className="muted" style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>
                {mx.tests}
              </span>
            </Field>
            <Field label={t('gates')}>
              <span className="muted" style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>
                {mx.gates}
              </span>
            </Field>
          </div>
        ) : null}
      </Panel>
      <details className="sec panel">
        <summary>{t('technical')}</summary>
        <Field label={t('technical')}>
          <Prose text={b['Technical summary']} known={known} />
        </Field>
        <Field label={t('implementation')}>
          <Prose text={b['Possible implementation']} known={known} />
        </Field>
        <Field label={t('effortBand')}>
          <Prose text={b.Effort} known={known} />
        </Field>
      </details>
    </div>
  );
}

export function TaskDetail({ id }: { id: string }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const task = data.task.get(id);
  if (!task) return <Empty>{t('notFound')}</Empty>;
  const known = (x: string) => data.byId.has(x);
  const f = task.fields;
  const e = task.entry ? data.entry.get(task.entry) : undefined;
  const sheet = data.sheetTask.get(id);
  const mx = data.matrixB.get(id);
  const sib = e?.tasks ?? [];
  const i = sib.indexOf(id);
  return (
    <div className="story">
      <Crumbs
        items={[
          [t('navHome'), '#/'],
          [t('navProposals'), '#/propuneri'],
          e ? [e.id, to(`/${e.id}`)] : [t('tasks')],
          [id],
        ]}
      />
      <div
        style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'flex-end', justifyContent: 'space-between' }}
      >
        <div className="story" style={{ gap: 10 }}>
          <Kicker>
            <span translate="no">{id}</span> · {task.milestone}
          </Kicker>
          <h1>{task.title}</h1>
          <div className="chips">
            {e ? <ScopeChip scope={e.scopeClass} /> : null}
            <Chip>
              {t('effort')} {task.effort}
            </Chip>
            {task.verify ? <Chip tone="warn">{t('verifyCount', { n: task.verify })}</Chip> : null}
          </div>
        </div>
        <div className="pager">
          {i > 0 ? <a href={to(`/${sib[i - 1]}`)}>← {sib[i - 1]}</a> : null}
          {i >= 0 && i < sib.length - 1 ? <a href={to(`/${sib[i + 1]}`)}>{sib[i + 1]} →</a> : null}
        </div>
      </div>
      <Panel title={t('story')}>
        <p style={{ fontSize: 18, lineHeight: 1.5, textWrap: 'pretty' }}>{task.story}</p>
        {e ? (
          <p className="muted">
            {t('serves')}:{' '}
            <a href={to(`/${e.id}`)}>
              {e.id} {e.name}
            </a>
          </p>
        ) : null}
      </Panel>
      <section className="grid2">
        <Panel title={t('inScope')}>
          <Prose text={f.In} known={known} />
        </Panel>
        <Panel title={t('outScope')}>
          <Prose text={f.Out} known={known} />
        </Panel>
      </section>
      <section className="grid2">
        <Panel title={t('acceptance')}>
          <Prose text={f['Acceptance criteria']} known={known} />
        </Panel>
        <Panel title={t('dependencies')}>
          <Field label={t('waitsFor')}>
            <IdLinks ids={[...task.depsPa, ...task.depsPt]} tone="warn" />
          </Field>
          <Field label={t('neededBy')}>
            <IdLinks
              ids={needsFirst(sheet?.unblocks ?? '').concat(sheet?.unblocks.match(/\bPT-\d+\b/g) ?? [])}
              tone="acc"
            />
          </Field>
          <Field label={t('ownerItems')}>
            {task.owner.length ? (
              task.owner.map((x) => <code key={x}>{x}</code>)
            ) : (
              <span className="muted">{t('none')}</span>
            )}
          </Field>
          <Prose text={f.Dependencies} known={known} />
        </Panel>
      </section>
      <WpRequestPanel taskKey={id} title={task.title} />
      <details className="sec panel">
        <summary>{t('technical')}</summary>
        <Field label={t('areas')}>
          <Prose text={f['Areas touched']} known={known} />
        </Field>
        <Field label={t('tests')}>
          <Prose text={f.Tests} known={known} />
        </Field>
        <Field label={t('effortBand')}>
          <Prose text={f.Effort} known={known} />
        </Field>
        {mx ? (
          <Field label={t('gates')}>
            <span className="muted" style={{ fontFamily: 'var(--mono)', fontSize: 12 }}>
              {mx.gates}
            </span>
          </Field>
        ) : null}
      </details>
    </div>
  );
}
