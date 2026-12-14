// Decisions: the ordered queue with progress and export, one decision as a card with its options and what it
// unblocks, the ADR candidates, open questions, risks and the approval sheet; plus the ADR, question and risk pages.
import { useState, type ReactElement } from 'react';
import { useApp, useLocale, useT } from '../ctx.tsx';
import { needsFirst, type AdrCandidate, type OrderRow, type Question, type Risk, type SheetEntry } from '../data.ts';
import { replaceParams, to } from '../router.ts';
import {
  Bar,
  Chip,
  Crumbs,
  Empty,
  Field,
  IdLinks,
  Kicker,
  Kpi,
  Linked,
  Panel,
  Para,
  ScopeChip,
  Table,
  formatNumber,
  useSort,
  type Tone,
} from '../components/ui.tsx';
import { PlanningControls, PlanningItemEditor, planningConfigured, usePlanning } from '../planning.tsx';
import { planningCopy } from '../planningCopy.ts';
import { queueOrder } from '../planningRecords.ts';
import { useDecisions, type Decision } from './decisions-store.ts';

const KINDS = ['approve', 'defer', 'reject', 'discuss'] as const;
type Kind = (typeof KINDS)[number];
const TONE: Record<Kind, 'ok' | 'warn' | 'dim' | 'acc'> = {
  approve: 'ok',
  defer: 'warn',
  reject: 'dim',
  discuss: 'acc',
};

function kindLabel(t: ReturnType<typeof useT>, d: Decision | undefined): { label: string; tone?: Tone | undefined } {
  if (!d?.d) return { label: t('dNone') };
  const key = { approve: 'dApprove', defer: 'dDefer', reject: 'dReject', discuss: 'dDiscuss' } as const;
  return { label: t(key[d.d]), tone: TONE[d.d] };
}

/** The entity an order row points at (PA or PO), when it names one. */
function target(data: ReturnType<typeof useApp>['data'], row: OrderRow): AdrCandidate | Question | null {
  const id = row.decision.match(/\b(?:PA|PO)-\d+\b/)?.[0];
  if (!id) return null;
  const hit = data.byId.get(id);
  return hit && (hit.kind === 'adr' || hit.kind === 'question') ? hit.item : null;
}

/** '(a) … (b) …' option text split into one item per letter. */
function options(text: string): [string, string][] {
  const parts = text.split(/\s*(?=\([a-f]\)\s)/).filter(Boolean);
  if (parts.length < 2) return [['', text]];
  return parts.map((p) => {
    const m = /^\(([a-f])\)\s*(.*)$/s.exec(p);
    return m ? [m[1] ?? '', m[2] ?? ''] : ['', p];
  });
}

function kindOf(t: ReturnType<typeof useT>, kind: string): string {
  if (/scope/i.test(kind)) return t('kindScope');
  if (/ADR/.test(kind)) return t('kindAdr');
  if (/OPEN/.test(kind)) return t('kindOpen');
  return kind;
}

function DecideBar({
  k,
  decisions,
  set,
}: {
  k: string;
  decisions: Record<string, Decision>;
  set: (key: string, patch: Decision) => void;
}): ReactElement {
  const t = useT();
  const planning = usePlanning();
  const d = decisions[k];
  const labels: Record<Kind, string> = {
    approve: t('dApprove'),
    defer: t('dDefer'),
    reject: t('dReject'),
    discuss: t('dDiscuss'),
  };
  if (planningConfigured) {
    const source = planning?.source.queue.find(({ order }) => `order:${order}` === k);
    return source ? <PlanningItemEditor key={source.key} itemKey={source.key} kind="decision" /> : <></>;
  }
  return (
    <div className="decide" role="group" aria-label={t('decisionLabel')}>
      {KINDS.map((kind) => (
        <button
          key={kind}
          type="button"
          className={`btn ${TONE[kind] === 'dim' ? '' : TONE[kind]}`}
          aria-pressed={d?.d === kind}
          onClick={() => set(k, { d: d?.d === kind ? undefined : kind })}
        >
          {labels[kind]}
        </button>
      ))}
      <input
        type="text"
        name={`note-${k}`}
        aria-label={t('noteLabel')}
        placeholder={t('noteFor')}
        key={d?.n ?? ''}
        defaultValue={d?.n ?? ''}
        autoComplete="off"
        onBlur={(e) => set(k, { n: e.target.value })}
      />
    </div>
  );
}

function useExport(): { exportAll: () => void } {
  const { data } = useApp();
  const [decisions] = useDecisions();
  return {
    exportAll: () => {
      const blob = new Blob(
        [JSON.stringify({ exportedAt: new Date().toISOString(), head: data.plan.meta.head, decisions }, null, 2)],
        { type: 'application/json' },
      );
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'ritm-plan-decisions.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
  };
}

function Progress(): ReactElement {
  const { data } = useApp();
  const t = useT();
  const [decisions, , clear] = useDecisions();
  const { exportAll } = useExport();
  const total = data.plan.sheet.order.length;
  const done = data.plan.sheet.order.filter((o) => decisions[`order:${o.order}`]?.d).length;
  return (
    <Panel title={t('progress')}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <b className="big" style={{ color: 'var(--warn)' }}>
          {done} / {total}
        </b>
        <span className="muted">{t('recorded')}</span>
      </div>
      <Bar value={done} max={total} tone="warn" label={`${done} / ${total}`} />
      <div className="actions">
        <button type="button" className="btn pri" onClick={exportAll} disabled={planningConfigured}>
          {t('exportBtn')}
        </button>
        <button
          type="button"
          className="btn"
          disabled={planningConfigured}
          onClick={() => {
            if (window.confirm(t('clearConfirm'))) clear();
          }}
        >
          {t('clearDecisions')}
        </button>
      </div>
    </Panel>
  );
}

function Queue({ current, limit }: { current?: string | undefined; limit?: number | undefined }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const [decisions] = useDecisions();
  // WS-AC-10-01: the visible order is the tested source queue order, not the order the rows are stored in.
  const ordered = queueOrder(data.plan.sheet.order);
  const rows = limit ? ordered.slice(0, limit) : ordered;
  return (
    <div className="queue">
      {rows.map((o) => {
        const k = kindLabel(t, decisions[`order:${o.order}`]);
        return (
          <a key={o.order} href={to(`/decizii/${o.order}`)} aria-current={current === o.order ? 'true' : undefined}>
            <span className="n">{o.order}</span>
            <span>
              <span className="q">
                <Linked
                  text={o.decision.length > 150 ? `${o.decision.slice(0, 149)}…` : o.decision}
                  known={() => false}
                />
              </span>
              <span className="s" style={{ display: 'block' }}>
                {kindOf(t, o.kind)} · {t('neededByMs', { ms: o.neededBy })} · {o.entries} {t('proposals')}
              </span>
            </span>
            <Chip tone={k.tone}>{k.label}</Chip>
          </a>
        );
      })}
    </div>
  );
}

export function Decisions({ params }: { params: URLSearchParams }): ReactElement {
  const { data, lang } = useApp();
  const t = useT();
  const locale = useLocale();
  const n = (x: number) => formatNumber(locale, x);
  const [decisions, set] = useDecisions();
  const [showAll, setShowAll] = useState(false);
  const spm = params.get('spm') ?? '';
  const sq = params.get('sq') ?? '';
  const [sort, onSort] = useSort('entry');
  const [limit, setLimit] = useState(30);
  const sheet = data.plan.sheet.entries.filter(
    (r) => (!spm || r.milestone === spm) && (!sq || `${r.entry} ${r.name}`.toLowerCase().includes(sq.toLowerCase())),
  );
  const adrCols = [
    {
      key: 'id',
      label: 'Id',
      render: (r: AdrCandidate) => (
        <a className="id" href={to(`/${r.id}`)}>
          {r.id}
        </a>
      ),
    },
    {
      key: 'q',
      label: t('check'),
      render: (r: AdrCandidate) => (
        <a href={to(`/${r.id}`)} style={{ color: 'var(--text)' }}>
          {r.question.length > 120 ? `${r.question.slice(0, 119)}…` : r.question}
        </a>
      ),
    },
    { key: 'n', label: t('proposals'), num: true, render: (r: AdrCandidate) => r.entries.length },
    { key: 'ms', label: t('milestone'), render: (r: AdrCandidate) => <span translate="no">{r.milestone}</span> },
  ];
  const poCols = [
    {
      key: 'id',
      label: 'Id',
      render: (r: Question) => (
        <a className="id" href={to(`/${r.id}`)}>
          {r.id}
        </a>
      ),
    },
    {
      key: 'q',
      label: t('check'),
      render: (r: Question) => (
        <a href={to(`/${r.id}`)} style={{ color: 'var(--text)' }}>
          {r.question.length > 140 ? `${r.question.slice(0, 139)}…` : r.question}
        </a>
      ),
    },
    { key: 'ms', label: t('milestone'), render: (r: Question) => <span translate="no">{r.neededBy}</span> },
    {
      key: 'who',
      label: t('whoDecides'),
      render: (r: Question) => (
        <span className="muted">{r.owner.length > 60 ? `${r.owner.slice(0, 59)}…` : r.owner}</span>
      ),
    },
  ];
  const riskCols = [
    {
      key: 'id',
      label: 'Id',
      render: (r: Risk) => (
        <a className="id" href={to(`/${r.id}`)}>
          {r.id}
        </a>
      ),
    },
    {
      key: 'r',
      label: t('risks'),
      render: (r: Risk) => (
        <a href={to(`/${r.id}`)} style={{ color: 'var(--text)' }}>
          {r.risk.length > 140 ? `${r.risk.slice(0, 139)}…` : r.risk}
        </a>
      ),
    },
    {
      key: 'l',
      label: t('likelihood'),
      render: (r: Risk) => (
        <span className="muted">{r.likelihood.length > 60 ? `${r.likelihood.slice(0, 59)}…` : r.likelihood}</span>
      ),
    },
  ];
  const sheetCols = [
    {
      key: 'entry',
      label: 'Id',
      sort: (r: SheetEntry) => r.entry,
      render: (r: SheetEntry) => (
        <a className="id" href={to(`/${r.entry}`)}>
          {r.entry}
        </a>
      ),
    },
    {
      key: 'name',
      label: t('gProposal'),
      sort: (r: SheetEntry) => r.name,
      render: (r: SheetEntry) => (
        <a href={to(`/${r.entry}`)} style={{ color: 'var(--text)' }}>
          {r.name}
        </a>
      ),
    },
    {
      key: 'ms',
      label: t('milestone'),
      sort: (r: SheetEntry) => r.milestone,
      render: (r: SheetEntry) => <span translate="no">{r.milestone}</span>,
    },
    {
      key: 'effort',
      label: t('effort'),
      num: true,
      sort: (r: SheetEntry) => Number(r.effort),
      render: (r: SheetEntry) => r.effort,
    },
    {
      key: 'scope',
      label: t('fScope'),
      render: (r: SheetEntry) => {
        const e = data.entry.get(r.entry);
        return e ? <ScopeChip scope={e.scopeClass} /> : r.scope;
      },
    },
    {
      key: 'needs',
      label: t('needsFirst'),
      render: (r: SheetEntry) => <IdLinks ids={needsFirst(r.needsFirst)} tone="warn" />,
    },
    {
      key: 'dec',
      label: t('decisionLabel'),
      sort: (r: SheetEntry) => decisions[r.entry]?.d ?? '',
      render: (r: SheetEntry) =>
        planningConfigured ? (
          <span className="muted">{planningCopy[lang].approvalSheetReadOnly}</span>
        ) : (
          <select
            aria-label={`${t('decisionLabel')} ${r.entry}`}
            value={decisions[r.entry]?.d ?? ''}
            onChange={(e) => set(r.entry, { d: (e.target.value || undefined) as Kind | undefined })}
            style={{
              minHeight: 36,
              border: '1px solid var(--line-strong)',
              borderRadius: 8,
              background: 'var(--raised)',
              color: 'var(--text)',
              font: '12px var(--font)',
            }}
          >
            <option value="">—</option>
            {KINDS.map((k) => (
              <option key={k} value={k}>
                {kindLabel(t, { d: k }).label}
              </option>
            ))}
          </select>
        ),
    },
  ];
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navDecisions')]]} />
      <div className="hero">
        <div className="story">
          <h1>{t('decTitle', { n: data.plan.sheet.order.length })}</h1>
          <p className="lead">{t(planningConfigured ? 'decLeadPlanning' : 'decLead')}</p>
        </div>
        <PlanningControls />
        <Progress />
      </div>
      <Panel title={t('queue')}>
        <Queue limit={showAll ? undefined : 12} />
        {!showAll ? (
          <div className="pager">
            <button type="button" className="btn" onClick={() => setShowAll(true)}>
              {t('showAll', { n: data.plan.sheet.order.length })}
            </button>
          </div>
        ) : null}
      </Panel>
      <section className="grid2">
        <Panel title={t('adrTitle', { n: data.plan.adrCandidates.length })}>
          <Table cols={adrCols} rows={data.plan.adrCandidates} rowKey={(r) => r.id} />
        </Panel>
        <Panel title={t('riskTitle', { n: data.plan.risks.length })}>
          <Table cols={riskCols} rows={data.plan.risks} rowKey={(r) => r.id} />
        </Panel>
      </section>
      <Panel title={t('openTitle', { n: data.plan.questions.length })}>
        <Table
          cols={poCols}
          rows={data.plan.questions}
          rowKey={(r) => r.id}
          limit={showAll ? undefined : 20}
          onMore={() => setShowAll(true)}
          moreLabel={t('showAll', { n: data.plan.questions.length })}
        />
      </Panel>
      <Panel title={t('sheetTitle')}>
        <div className="filters">
          <label>
            {t('milestone')}
            <select value={spm} onChange={(e) => replaceParams({ spm: e.target.value, sq })}>
              <option value="">{t('all')}</option>
              {data.plan.milestones.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.id} {m.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            {t('search')}
            <input
              type="search"
              name="sq"
              placeholder={t('search')}
              value={sq}
              autoComplete="off"
              onChange={(e) => replaceParams({ spm, sq: e.target.value })}
            />
          </label>
        </div>
        <p className="muted">{t('showing', { shown: n(sheet.length), total: n(data.plan.sheet.entries.length) })}</p>
        <Table
          cols={sheetCols}
          rows={sheet}
          sort={sort}
          onSort={onSort}
          rowKey={(r) => r.entry}
          limit={limit}
          onMore={() => setLimit(1000)}
          moreLabel={t('showAll', { n: sheet.length })}
        />
      </Panel>
    </div>
  );
}

export function DecisionDetail({ order }: { order: string }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const [decisions, set] = useDecisions();
  const row = data.plan.sheet.order.find((o) => o.order === order);
  if (!row) return <Empty>{t('notFound')}</Empty>;
  const known = (x: string) => data.byId.has(x);
  const tgt = target(data, row);
  const ordered = queueOrder(data.plan.sheet.order);
  const i = ordered.indexOf(row);
  const prev = ordered[i - 1];
  const next = ordered[i + 1];
  const entryIds = tgt ? ('entries' in tgt ? tgt.entries : tgt.refs.pf) : [];
  const taskCount =
    tgt && 'entries' in tgt
      ? data.plan.tasks.filter((x) => x.depsPa.includes(tgt.id)).length
      : tgt
        ? data.plan.tasks.filter((x) => x.po.includes(tgt.id)).length
        : 0;
  const optText = tgt ? tgt.options : '';
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navDecisions'), '#/decizii'], [`#${order}`]]} />
      <section className="grid2" style={{ alignItems: 'start' }}>
        <Panel hot>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <Chip tone="warn">
              #{order} · {t('decisionOf', { i: i + 1, n: data.plan.sheet.order.length })} · {kindOf(t, row.kind)}
              {tgt ? <span translate="no">&nbsp;{tgt.id}</span> : null}
            </Chip>
            <Kicker>
              {t('unblocksBoth', { entries: row.entries })}
              {taskCount ? ` · ${taskCount} ${t('tasks')}` : ''}
            </Kicker>
          </div>
          <h1 style={{ fontSize: 'clamp(22px, 2.6vw, 30px)' }}>{tgt ? tgt.question : row.decision}</h1>
          {tgt && 'why' in tgt ? <Para text={tgt.why} known={known} /> : null}
          {optText ? (
            <div className="story" style={{ gap: 8 }}>
              <Kicker>{t('optionsTitle')}</Kicker>
              {options(optText).map(([letter, text], k) => (
                <div key={k} className="opt">
                  {letter ? <b>({letter})</b> : null}
                  <span>
                    <Linked text={text} known={known} />
                  </span>
                </div>
              ))}
            </div>
          ) : null}
          {tgt && 'evidence' in tgt ? (
            <Field label={t('evidence')}>
              <Linked text={tgt.evidence} known={known} />
            </Field>
          ) : null}
          <Field label={t('source')}>
            <Linked text={row.source} known={known} /> · {t('neededByMs', { ms: row.neededBy })}
          </Field>
          <PlanningControls />
          <DecideBar k={`order:${order}`} decisions={decisions} set={set} />
          <div className="pager">
            {prev ? <a href={to(`/decizii/${prev.order}`)}>← #{prev.order}</a> : null}
            {next ? <a href={to(`/decizii/${next.order}`)}>#{next.order} →</a> : null}
          </div>
        </Panel>
        <div className="story">
          {tgt ? (
            <Panel title={t('entriesWaiting')}>
              <IdLinks ids={entryIds} />
              <a href={to(`/${tgt.id}`)}>{tgt.id} →</a>
            </Panel>
          ) : null}
          <Panel title={t('queue')}>
            <Queue current={order} limit={14} />
            <a href="#/decizii">{t('showAll', { n: data.plan.sheet.order.length })} →</a>
          </Panel>
        </div>
      </section>
    </div>
  );
}

export function AdrDetail({ id }: { id: string }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const p = data.plan.adrCandidates.find((x) => x.id === id);
  if (!p) return <Empty>{t('notFound')}</Empty>;
  const known = (x: string) => data.byId.has(x);
  const pos = data.plan.questions.filter((q) => q.refs.pa.includes(id) || q.why.includes(id));
  const tasks = data.plan.tasks.filter((x) => x.depsPa.includes(id));
  const order = data.plan.sheet.order.find((o) => o.decision.includes(id));
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navDecisions'), '#/decizii'], [id]]} />
      <Kicker>
        <span translate="no">{id}</span> · {t('kindAdr')}
        {order ? (
          <span>
            {' '}
            · <a href={to(`/decizii/${order.order}`)}>#{order.order}</a>
          </span>
        ) : null}
      </Kicker>
      <h1 style={{ fontSize: 'clamp(22px, 2.6vw, 30px)' }}>{p.question}</h1>
      <section className="kpis">
        <Kpi value={p.entries.length} label={t('entriesWaiting')} href="#entries" />
        <Kpi value={tasks.length} label={t('tasksNaming')} tone="plain" href="#tasks" />
        <Kpi
          value={p.milestone}
          label={t('neededByMs', { ms: '' }).trim()}
          sub={p.earliest}
          href={to(`/${p.milestone}`)}
          tone="plain"
        />
      </section>
      <section className="grid2">
        <Panel title={t('optionsTitle')}>
          {options(p.options).map(([letter, text], k) => (
            <div key={k} className="opt">
              {letter ? <b>({letter})</b> : null}
              <span>
                <Linked text={text} known={known} />
              </span>
            </div>
          ))}
        </Panel>
        <Panel title={t('evidence')}>
          <Para text={p.evidence} known={known} />
          <Field label={t('relation')}>
            <Linked text={p.relation} known={known} />
          </Field>
          <Field label={t('ownerItems')}>
            <Linked text={p.owner} known={known} />
          </Field>
        </Panel>
      </section>
      <section className="grid2">
        <Panel title={t('entries')} id="entries">
          <IdLinks ids={p.entries} />
        </Panel>
        <Panel title={t('openTitle', { n: pos.length })}>
          {pos.length ? (
            pos.map((q) => (
              <div key={q.id}>
                <a className="id" href={to(`/${q.id}`)}>
                  {q.id}
                </a>{' '}
                {q.question.length > 120 ? `${q.question.slice(0, 119)}…` : q.question}
              </div>
            ))
          ) : (
            <span className="muted">{t('none')}</span>
          )}
        </Panel>
      </section>
      <Panel title={`${t('tasksNaming')} (${tasks.length})`} id="tasks">
        <IdLinks ids={tasks.map((x) => x.id)} />
      </Panel>
    </div>
  );
}

export function QuestionDetail({ id }: { id: string }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const q = data.plan.questions.find((x) => x.id === id);
  if (!q) return <Empty>{t('notFound')}</Empty>;
  const known = (x: string) => data.byId.has(x);
  const order = data.plan.sheet.order.find((o) => o.decision.includes(id));
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navDecisions'), '#/decizii'], [id]]} />
      <Kicker>
        <span translate="no">{id}</span> · {t('kindOpen')}
        {order ? (
          <span>
            {' '}
            · <a href={to(`/decizii/${order.order}`)}>#{order.order}</a>
          </span>
        ) : null}
      </Kicker>
      <h1 style={{ fontSize: 'clamp(22px, 2.6vw, 30px)' }}>{q.question}</h1>
      <section className="grid2">
        <Panel title={t('whyMatters')}>
          <Para text={q.why} known={known} />
          <Field label={t('neededByMs', { ms: '' }).trim()}>
            <Linked text={q.neededBy} known={known} />
          </Field>
        </Panel>
        <Panel title={t('optionsTitle')}>
          {options(q.options).map(([letter, text], k) => (
            <div key={k} className="opt">
              {letter ? <b>({letter})</b> : null}
              <span>
                <Linked text={text} known={known} />
              </span>
            </div>
          ))}
          <Field label={t('whoDecides')}>
            <Linked text={q.owner} known={known} />
          </Field>
          <Field label={t('existing')}>
            <Linked text={q.existing} known={known} />
          </Field>
        </Panel>
      </section>
      <section className="grid3">
        <Panel title={t('entries')}>
          <IdLinks ids={q.refs.pf} />
        </Panel>
        <Panel title={t('kindAdr')}>
          <IdLinks ids={q.refs.pa} />
        </Panel>
        <Panel title={t('tasks')}>
          <IdLinks ids={q.refs.pt} />
        </Panel>
      </section>
    </div>
  );
}

export function RiskDetail({ id }: { id: string }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const r = data.plan.risks.find((x) => x.id === id);
  if (!r) return <Empty>{t('notFound')}</Empty>;
  const known = (x: string) => data.byId.has(x);
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navDecisions'), '#/decizii'], [id]]} />
      <Kicker>
        <span translate="no">{id}</span> · {t('risks')}
      </Kicker>
      <h1 style={{ fontSize: 'clamp(22px, 2.6vw, 30px)' }}>{r.risk}</h1>
      <section className="grid2">
        <Panel title={t('cause')}>
          <Para text={r.cause} known={known} />
        </Panel>
        <Panel title={t('effect')}>
          <Para text={r.effect} known={known} />
        </Panel>
      </section>
      <section className="grid2">
        <Panel title={t('likelihood')}>
          <Para text={r.likelihood} known={known} />
        </Panel>
        <Panel title={t('mitigation')}>
          <Para text={r.mitigation} known={known} />
          <Field label={t('whoDecides')}>
            <Linked text={r.owner} known={known} />
          </Field>
          <Field label={t('existing')}>
            <Linked text={r.existing} known={known} />
          </Field>
        </Panel>
      </section>
    </div>
  );
}
