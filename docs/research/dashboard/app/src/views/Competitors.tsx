// Competitors: one card per app, the coverage heatmap (areas × apps), the catalogue of distinct features and the raw
// rows; plus the catalogue feature page and the raw row page.
import { useState, type ReactElement } from 'react';
import { useApp, useLocale, useT } from '../ctx.tsx';
import { to, replaceParams } from '../router.ts';
import {
  Chip,
  Crumbs,
  Empty,
  Field,
  IdLinks,
  Kicker,
  Linked,
  Panel,
  Table,
  formatNumber,
  useSort,
} from '../components/ui.tsx';
import type { Catalogue, CompetitorApp, RawRow } from '../data.ts';

const shortPublisher = (s: string | undefined) => (s ?? '').split(/[;(]/)[0]?.trim() ?? '';

function AppCard({ app }: { app: CompetitorApp }): ReactElement {
  const t = useT();
  const locale = useLocale();
  const n = (x: number) => formatNumber(locale, x);
  const top = Object.entries(app.areas)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  return (
    <a className="card" href={to(`/capitol/${app.chapter}`)}>
      <Kicker>{t('chapterOf', { n: app.chapter })}</Kicker>
      <h2 translate="no">{app.name}</h2>
      <p className="clamp">{shortPublisher(app.identity?.publisher) || app.identityLine}</p>
      <div className="meta">
        <span>
          <b style={{ color: 'var(--text)' }}>{n(app.rawCount)}</b> {t('rawRows')}
        </span>
        <span>
          <b style={{ color: 'var(--text)' }}>{n(app.catalogueIds.length)}</b> {t('features')}
        </span>
        <span>{t(app.pricing.length === 1 ? 'tiers' : 'tiersMany', { n: app.pricing.length })}</span>
      </div>
      <div className="chips">
        {top.map(([area, count]) => (
          <Chip key={area}>
            {area} · {count}
          </Chip>
        ))}
      </div>
    </a>
  );
}

function Heatmap(): ReactElement {
  const { data } = useApp();
  const t = useT();
  const areas = [...new Set(data.plan.catalogue.map((c) => c.area))];
  const apps = data.plan.apps.filter((a) => a.catalogueIds.length);
  const totals = Object.fromEntries(areas.map((a) => [a, data.plan.catalogue.filter((c) => c.area === a).length]));
  return (
    <Panel title={t('coverage')}>
      <p className="muted">{t('coverageNote')}</p>
      <div className="twrap" tabIndex={0} role="region" aria-label={t('coverage')}>
        <div
          className="heat"
          style={{
            gridTemplateColumns: `minmax(180px, 1.4fr) repeat(${apps.length}, minmax(64px, 1fr))`,
            minWidth: 560,
          }}
          role="table"
          aria-label={t('coverage')}
        >
          <div style={{ display: 'contents' }} role="row">
            <div className="h" role="columnheader">
              {t('area')}
            </div>
            {apps.map((a) => (
              <div key={a.id} className="h" role="columnheader" translate="no">
                {a.short}
              </div>
            ))}
          </div>
          {areas.map((area) => (
            <div key={area} style={{ display: 'contents' }} role="row">
              <div className="r" role="rowheader">
                {area}{' '}
                <span className="muted" style={{ marginLeft: 6 }}>
                  {totals[area]}
                </span>
              </div>
              {apps.map((a) => {
                const v = a.areas[area] ?? 0;
                const max = totals[area] ?? 1;
                const pct = Math.round((100 * v) / max);
                return (
                  <div
                    key={a.id}
                    className="cell"
                    role="cell"
                    style={{ background: `color-mix(in srgb, var(--accent) ${Math.round(pct * 0.4)}%, var(--panel))` }}
                    title={`${a.short}: ${v} / ${max} ${area}`}
                  >
                    {v || (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="sr-only">0</span>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}

export function Competitors({ params }: { params: URLSearchParams }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const locale = useLocale();
  const n = (x: number) => formatNumber(locale, x);
  const tab = params.get('tab') ?? 'apps';
  const area = params.get('area') ?? '';
  const app = params.get('app') ?? '';
  const q = params.get('q') ?? '';
  const set = (patch: Record<string, string>) => replaceParams({ tab, area, app, q, ...patch });
  const areas = [...new Set(data.plan.catalogue.map((c) => c.area))];
  const [limit, setLimit] = useState(60);
  const [sort, onSort] = useSort('id');
  const match = (s: string) => !q || s.toLowerCase().includes(q.toLowerCase());
  const features = data.plan.catalogue.filter(
    (c) =>
      (!area || c.area === area) &&
      (!app || c.rawIds.some((r) => r.startsWith(`RAW-${app}-`))) &&
      match(`${c.id} ${c.name} ${c.names} ${c.apps}`),
  );
  const raws = data.plan.raw.filter(
    (r) => (!app || r.app === app) && match(`${r.id} ${r.feature} ${r.section} ${r.tier}`),
  );
  const tabs: [string, string][] = [
    ['apps', t('tabApps')],
    ['features', t('tabFeatures')],
    ['raw', t('tabRaw')],
  ];
  const rawCols = [
    {
      key: 'id',
      label: 'Id',
      sort: (r: RawRow) => r.id,
      render: (r: RawRow) => (
        <a className="id" href={to(`/${r.id}`)}>
          {r.id}
        </a>
      ),
    },
    {
      key: 'app',
      label: t('apps'),
      sort: (r: RawRow) => r.app,
      render: (r: RawRow) => <span translate="no">{data.plan.apps.find((a) => a.id === r.app)?.short ?? r.app}</span>,
    },
    {
      key: 'feature',
      label: t('features'),
      render: (r: RawRow) => <Linked text={r.feature} known={(id) => data.known(id)} />,
    },
    { key: 'tier', label: t('tier'), render: (r: RawRow) => <span className="muted">{r.tier}</span> },
    { key: 'cat', label: t('catFrom'), render: (r: RawRow) => <IdLinks ids={data.rawToCat.get(r.id) ?? []} /> },
    {
      key: 'line',
      label: t('source'),
      num: true,
      sort: (r: RawRow) => r.line ?? 0,
      render: (r: RawRow) => (r.line ? <a href={to(`/linie/${r.line}`)}>{r.line}</a> : null),
    },
  ];
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navCompetitors')]]} />
      <h1>{t('compTitle', { n: data.plan.apps.length })}</h1>
      <p className="lead">{t('compLead', { cat: data.plan.catalogue.length })}</p>
      <nav className="actions" aria-label={t('navCompetitors')}>
        {tabs.map(([id, label]) => (
          <a
            key={id}
            aria-current={tab === id ? 'page' : undefined}
            className={tab === id ? 'btn pri' : 'btn'}
            href={to('/competitori', { tab: id, area, app, q })}
          >
            {label}
          </a>
        ))}
      </nav>
      {tab === 'apps' ? (
        <div className="story">
          <div className="cards">
            {data.plan.apps.map((a) => (
              <AppCard key={a.id} app={a} />
            ))}
          </div>
          <Heatmap />
        </div>
      ) : null}
      {tab !== 'apps' ? (
        <Panel>
          <div className="filters">
            {tab === 'features' ? (
              <label>
                {t('area')}
                <select value={area} onChange={(e) => set({ area: e.target.value })}>
                  <option value="">{t('all')}</option>
                  {areas.map((a) => (
                    <option key={a}>{a}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <label>
              {t('apps')}
              <select value={app} onChange={(e) => set({ app: e.target.value })}>
                <option value="">{t('all')}</option>
                {data.plan.apps.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.short}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t('search')}
              <input
                type="search"
                name="q"
                placeholder={t('search')}
                value={q}
                autoComplete="off"
                onChange={(e) => set({ q: e.target.value })}
              />
            </label>
            <button type="button" className="btn" onClick={() => set({ area: '', app: '', q: '' })}>
              {t('clear')}
            </button>
          </div>
          <p className="muted">
            {t('showing', {
              shown: n(tab === 'features' ? features.length : raws.length),
              total: n(tab === 'features' ? data.plan.catalogue.length : data.plan.raw.length),
            })}
          </p>
          {tab === 'features' ? (
            <div className="cards">
              {features.slice(0, limit).map((c) => (
                <FeatureCard key={c.id} c={c} />
              ))}
            </div>
          ) : (
            <Table
              cols={rawCols}
              rows={raws}
              sort={sort}
              onSort={onSort}
              rowKey={(r) => r.id}
              limit={limit}
              onMore={() => setLimit(10000)}
              moreLabel={t('showAll', { n: raws.length })}
            />
          )}
          {tab === 'features' && features.length > limit ? (
            <div className="pager">
              <button type="button" className="btn" onClick={() => setLimit(10000)}>
                {t('showAll', { n: features.length })}
              </button>
            </div>
          ) : null}
        </Panel>
      ) : null}
    </div>
  );
}

function FeatureCard({ c }: { c: Catalogue }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const apps = c.apps
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const entries = data.catToEntries.get(c.id) ?? [];
  const plain = entries[0] ? data.entry.get(entries[0])?.bullets['Plain explanation'] : undefined;
  return (
    <a className="card" href={to(`/${c.id}`)}>
      <Kicker>{c.area}</Kicker>
      <h2>{c.name}</h2>
      <p className="clamp">{plain ?? c.names}</p>
      <div className="meta">
        <span className="id" translate="no">
          {c.id}
        </span>
        <span>{t('hasIt', { n: apps.length })}</span>
        <span>
          {c.rawIds.length} {t('rawRows')}
        </span>
      </div>
    </a>
  );
}

export function CatalogueDetail({ id }: { id: string }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const c = data.catalogue.get(id);
  if (!c) return <Empty>{t('notFound')}</Empty>;
  const impl = data.plan.implementation[id] ?? { rows: [], usersSay: '' };
  const entries = data.catToEntries.get(id) ?? [];
  const known = (x: string) => data.known(x);
  return (
    <div className="story">
      <Crumbs
        items={[
          [t('navHome'), '#/'],
          [t('navCompetitors'), '#/competitori?tab=features'],
          [c.area, to('/competitori', { tab: 'features', area: c.area })],
          [id],
        ]}
      />
      <h1>
        <span className="id" style={{ fontSize: '0.6em' }} translate="no">
          {id}
        </span>{' '}
        {c.name}
      </h1>
      <p className="lead">{c.names}</p>
      <section className="grid3">
        <Panel title={t('apps')}>
          <div className="chips">
            {c.apps.split(',').map((a) => (
              <Chip key={a} title={a.trim()}>
                <span translate="no">{a.trim()}</span>
              </Chip>
            ))}
          </div>
        </Panel>
        <Panel title={t('proposedAs')}>
          {entries.length ? (
            entries.map((e) => (
              <a key={e} href={to(`/${e}`)}>
                <span className="id">{e}</span> {data.entry.get(e)?.name}
              </a>
            ))
          ) : (
            <span className="muted">{t('none')}</span>
          )}
        </Panel>
        <Panel title={t('rawBehind')}>
          <IdLinks ids={c.rawIds} />
          {c.tags ? (
            <p className="muted">
              <Linked text={c.tags} known={known} />
            </p>
          ) : null}
        </Panel>
      </section>
      <Panel title={t('howEachApp')}>
        <div className="cards">
          {impl.rows.map((r, i) => (
            <div key={i} className="card">
              <Kicker>
                <span translate="no">{r.app}</span>
              </Kicker>
              <p style={{ color: 'var(--text-2)' }}>
                <Linked text={r.behaviour} known={known} />
              </p>
              <div className="meta">
                <Chip>{r.tier}</Chip>
                <Chip>{r.platform}</Chip>
                {r.firstSeen && r.firstSeen !== 'unknown' ? <Chip>{`${t('firstSeen')}: ${r.firstSeen}`}</Chip> : null}
              </div>
              {r.limits ? (
                <p className="muted">
                  <Linked text={r.limits} known={known} />
                </p>
              ) : null}
              <div className="meta">
                <IdLinks ids={r.raw} />
                <Linked text={r.source.replace(/line (\d+)/g, 'competitor-research.md:$1')} known={known} />
              </div>
            </div>
          ))}
        </div>
        {impl.usersSay ? (
          <Field label={t('usersSay')}>
            <Linked text={impl.usersSay} known={known} />
          </Field>
        ) : (
          <p className="muted">{t('noUsersSay')}</p>
        )}
      </Panel>
    </div>
  );
}

export function RawDetail({ id }: { id: string }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const hit = data.byId.get(id);
  if (!hit || hit.kind !== 'raw') return <Empty>{t('notFound')}</Empty>;
  const r = hit.item;
  const app = data.plan.apps.find((a) => a.id === r.app);
  const cats = data.rawToCat.get(id) ?? [];
  const known = (x: string) => data.known(x);
  return (
    <div className="story">
      <Crumbs
        items={[
          [t('navHome'), '#/'],
          [t('navCompetitors'), '#/competitori?tab=raw'],
          [app?.short ?? r.app, app ? to(`/capitol/${app.chapter}`) : undefined],
          [id],
        ]}
      />
      <h1>
        <span className="id" style={{ fontSize: '0.6em' }} translate="no">
          {id}
        </span>
      </h1>
      <p className="lead">
        <Linked text={r.feature} known={known} />
      </p>
      <section className="grid2">
        <Panel>
          <Field label={t('apps')}>
            <span translate="no">{app?.name ?? r.app}</span>
          </Field>
          <Field label={t('tier')}>
            <Linked text={r.tier} known={known} />
          </Field>
          {r.tags ? (
            <Field label={t('detail')}>
              <Linked text={r.tags} known={known} />
            </Field>
          ) : null}
          <Field label={t('source')}>
            <Linked text={r.source} known={known} />{' '}
            {r.line ? <a href={to(`/linie/${r.line}`)}>· {t('openLine', { n: r.line })}</a> : null}
          </Field>
        </Panel>
        <Panel>
          <Field label={t('catFrom')}>
            <IdLinks ids={cats} />
          </Field>
          <Field label={t('entries')}>
            <IdLinks ids={cats.flatMap((c) => data.catToEntries.get(c) ?? [])} />
          </Field>
        </Panel>
      </section>
    </div>
  );
}
