// The research document itself: one chapter (its sections and the raw rows that cite it) and one line in context.
import { useEffect, useState, type ReactElement } from 'react';
import { useApp, useLocale, useT } from '../ctx.tsx';
import { loadResearch, type Research } from '../data.ts';
import { to } from '../router.ts';
import { Crumbs, Empty, Field, IdLinks, Linked, Panel, formatNumber } from '../components/ui.tsx';

function useResearch(): { research: Research | null; error: string | null } {
  const [research, setResearch] = useState<Research | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    loadResearch()
      .then((x) => {
        if (live) setResearch(x);
      })
      .catch((e: unknown) => {
        if (live) setError(e instanceof Error ? e.message : String(e));
      });
    return () => {
      live = false;
    };
  }, []);
  return { research, error };
}

function Source({
  research,
  from,
  until,
  hit,
}: {
  research: Research;
  from: number;
  until: number;
  hit?: number;
}): ReactElement {
  const { data } = useApp();
  const known = (x: string) => data.known(x);
  const lines: ReactElement[] = [];
  for (let i = from; i <= until; i++) {
    lines.push(
      <span key={i} className={i === hit ? 'ln hit' : 'ln'} id={`L${i}`}>
        <i>{i}</i>
        <Linked text={research.lines[i - 1] ?? ''} known={known} />
      </span>,
    );
  }
  return <pre className="src">{lines}</pre>;
}

export function LineView({ line }: { line: number }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const locale = useLocale();
  const { research, error } = useResearch();
  const chapter = data.plan.chapters.filter((c) => c.line <= line).pop();
  const raws = data.plan.raw.filter((r) => r.line === line).map((r) => r.id);
  const cats = [...new Set(raws.flatMap((r) => data.rawToCat.get(r) ?? []))];
  const cite = `competitor-research.md:${line}`;
  const entries = data.plan.entries
    .filter((e) => e.basis.includes(cite) || Object.values(e.bullets).some((b) => b.includes(cite)))
    .map((e) => e.id);
  const span = 14;
  if (error)
    return (
      <Empty>
        {t('loadError')} <code>{error}</code>
      </Empty>
    );
  if (!research) return <Empty aria-live="polite">{t('researchLoading')}</Empty>;
  if (!(line >= 1 && line <= research.lines.length)) return <Empty>{t('notFound')}</Empty>;
  const n = (x: number) => formatNumber(locale, x);
  return (
    <div className="story">
      <Crumbs
        items={[
          [t('navHome'), '#/'],
          [t('navCompetitors'), '#/competitori'],
          chapter ? [t('chapterOf', { n: chapter.n }), to(`/capitol/${chapter.n}`)] : [t('research')],
          [t('openLine', { n: line })],
        ]}
      />
      <h1>{t('lineTitle', { n: n(line) })}</h1>
      <section className="grid3">
        <Panel title={t('rawCiting')}>
          <IdLinks ids={raws} />
        </Panel>
        <Panel title={t('catFrom')}>
          <IdLinks ids={cats} />
        </Panel>
        <Panel title={t('entriesCiting')}>
          <IdLinks ids={entries} />
        </Panel>
      </section>
      <Panel title={t('context', { n: span })}>
        <Source
          research={research}
          from={Math.max(1, line - span)}
          until={Math.min(research.lines.length, line + span)}
          hit={line}
        />
        <div className="pager">
          <a href={to(`/linie/${Math.max(1, line - 30)}`)}>← {t('earlier')}</a>
          <a href={to(`/linie/${Math.min(research.lines.length, line + 30)}`)}>{t('later')} →</a>
        </div>
      </Panel>
    </div>
  );
}

export function ChapterView({ n: num }: { n: number }): ReactElement {
  const { data } = useApp();
  const t = useT();
  const { research, error } = useResearch();
  const chapter = data.plan.chapters.find((c) => c.n === num);
  const app = data.plan.apps.find((a) => a.chapter === num);
  if (!chapter) return <Empty>{t('notFound')}</Empty>;
  const known = (x: string) => data.known(x);
  const rows = data.plan.raw.filter((r) => r.line !== null && r.line >= chapter.line && r.line <= chapter.end);
  const cats = [...new Set(rows.flatMap((r) => data.rawToCat.get(r.id) ?? []))];
  const sections = (research?.headings ?? []).filter(
    (h) => h.line >= chapter.line && h.line <= chapter.end && h.level >= 3,
  );
  return (
    <div className="story">
      <Crumbs items={[[t('navHome'), '#/'], [t('navCompetitors'), '#/competitori'], [t('chapterOf', { n: num })]]} />
      <h1 translate="no">{app?.name ?? chapter.name}</h1>
      {app?.identity ? (
        <section className="grid2">
          <Panel>
            <Field label={t('publisher')}>
              <Linked text={app.identity.publisher} known={known} />
            </Field>
            <Field label={t('platforms')}>
              <Linked text={app.identity.platforms} known={known} />
            </Field>
            <Field label="App Store">
              <Linked text={app.identity.appStore} known={known} />
            </Field>
            <Field label="Google Play">
              <Linked text={app.identity.googlePlay} known={known} />
            </Field>
          </Panel>
          <Panel title={t('pricing')}>
            {app.pricing.length ? (
              <div className="twrap" tabIndex={0} role="region" aria-label={t('pricing')}>
                <table className="t">
                  <thead>
                    <tr>
                      <th>{t('tier')}</th>
                      <th>{t('price')}</th>
                      <th>{t('period')}</th>
                      <th>{t('includes')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {app.pricing.map((p) => (
                      <tr key={p.tier}>
                        <td>{p.tier.replace(/^[^,]+,\s*/, '')}</td>
                        <td>
                          <Linked text={p.price} known={known} />
                        </td>
                        <td>{p.period}</td>
                        <td>
                          <Linked text={p.includes} known={known} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <span className="muted">{t('none')}</span>
            )}
          </Panel>
        </section>
      ) : null}
      <section className="grid2">
        <Panel title={t('chapterSections')}>
          {sections.length ? (
            sections.map((s) => (
              <a
                key={s.line}
                href={to(`/linie/${s.line}`)}
                style={{ paddingLeft: (s.level - 3) * 16, fontSize: 13, color: 'var(--text-2)' }}
              >
                {s.text.replace(/^.*? — /, '')} <span className="muted">{s.line}</span>
              </a>
            ))
          ) : (
            <span className="muted">{research ? t('none') : t('researchLoading')}</span>
          )}
        </Panel>
        <Panel title={t('catFrom')}>
          <p className="muted">
            {rows.length} {t('rawRows')}
          </p>
          <IdLinks ids={cats} />
        </Panel>
      </section>
      {error ? (
        <Empty>
          {t('loadError')} <code>{error}</code>
        </Empty>
      ) : null}
      {research ? (
        <Panel title={t('research')}>
          <Source research={research} from={chapter.line} until={Math.min(chapter.end, chapter.line + 80)} />
          <a href={to(`/linie/${Math.min(chapter.end, chapter.line + 80)}`)}>{t('later')} →</a>
        </Panel>
      ) : null}
    </div>
  );
}
