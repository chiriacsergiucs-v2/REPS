// Small presentational pieces shared by the views. Ids in free text become links (`Linked`); values from the research
// documents are rendered as text, never as markup.
import { Fragment, useState, type ReactElement, type ReactNode } from 'react';
import { useT } from '../ctx.tsx';
import { to } from '../router.ts';

export const ID_RE = /\b(?:CAT|RAW-[A-Z]+|PF|PA|PM|PT|PRK|PO|ED)-\d+\b/g;
const LINE_RE = /competitor-research\.md:(\d+)/g;
const TOKEN_RE = new RegExp(`${ID_RE.source}|${LINE_RE.source}|\\[VERIFY[^\\]]*\\]`, 'g');

/** Text with entity ids and research-line citations turned into links and `[VERIFY]` tags into chips. */
export function Linked({ text, known }: { text: string; known?: ((id: string) => boolean) | undefined }): ReactElement {
  const parts: ReactNode[] = [];
  let last = 0;
  let key = 0;
  for (const m of text.matchAll(TOKEN_RE)) {
    const s = m[0];
    const i = m.index ?? 0;
    if (i > last) parts.push(text.slice(last, i));
    if (s.startsWith('[VERIFY'))
      parts.push(
        <span key={key++} className="verify">
          {s}
        </span>,
      );
    else if (s.startsWith('competitor-research.md:'))
      parts.push(
        <a key={key++} href={to(`/linie/${s.slice(23)}`)}>
          {s}
        </a>,
      );
    else if (!known || known(s))
      parts.push(
        <a key={key++} className="id" href={to(`/${s}`)}>
          {s}
        </a>,
      );
    else parts.push(s);
    last = i + s.length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <Fragment>{parts}</Fragment>;
}

export function Kicker({ children }: { children: ReactNode }): ReactElement {
  return <div className="kicker">{children}</div>;
}

export function Panel({
  title,
  children,
  hot,
  id,
}: {
  title?: ReactNode;
  children: ReactNode;
  hot?: boolean | undefined;
  id?: string | undefined;
}): ReactElement {
  return (
    <section className={hot ? 'panel hot' : 'panel'} id={id} aria-labelledby={id ? `${id}-h` : undefined}>
      {title ? <h2 id={id ? `${id}-h` : undefined}>{title}</h2> : null}
      {children}
    </section>
  );
}

export function Field({ label, children }: { label: ReactNode; children: ReactNode }): ReactElement {
  return (
    <div className="field">
      <div className="kicker">{label}</div>
      <div className="v">{children}</div>
    </div>
  );
}

export type Tone = 'ok' | 'warn' | 'acc' | 'mix' | 'dim';
export function Chip({
  tone,
  children,
  title,
}: {
  tone?: Tone | undefined;
  children: ReactNode;
  title?: string | undefined;
}): ReactElement {
  return (
    <span className={tone ? `chip ${tone}` : 'chip'} title={title}>
      {children}
    </span>
  );
}

export type BarTone = 'warn' | 'pass' | 'acc' | 'mix';
export function Bar({
  value,
  max,
  tone,
  label,
}: {
  value: number;
  max: number;
  tone?: BarTone | undefined;
  label?: string | undefined;
}): ReactElement {
  const w = max > 0 ? Math.max(1, Math.round((100 * value) / max)) : 0;
  return (
    <div className="bar" role="img" aria-label={label ?? `${value} / ${max}`} title={label ?? `${value} / ${max}`}>
      <span className={tone} style={{ width: `${w}%` }} />
    </div>
  );
}

export function BarRow({
  label,
  value,
  max,
  tone,
  format,
}: {
  label: ReactNode;
  value: number;
  max: number;
  tone?: BarTone | undefined;
  format: (n: number) => string;
}): ReactElement {
  return (
    <div className="barrow">
      <span style={{ minWidth: 0 }}>{label}</span>
      <Bar
        value={value}
        max={max}
        tone={tone}
        label={`${typeof label === 'string' ? `${label}: ` : ''}${format(value)} / ${format(max)}`}
      />
      <span className="n">{format(value)}</span>
    </div>
  );
}

export function IdLinks({
  ids,
  tone,
  empty,
}: {
  ids: string[];
  tone?: Tone | undefined;
  empty?: string | undefined;
}): ReactElement {
  const t = useT();
  if (!ids.length) return <span className="muted">{empty ?? t('none')}</span>;
  return (
    <span className="chips">
      {ids.map((id) => (
        <a key={id} className={tone ? `chip ${tone} id` : 'chip id'} href={to(`/${id}`)}>
          {id}
        </a>
      ))}
    </span>
  );
}

export function Crumbs({ items }: { items: [string, (string | undefined)?][] }): ReactElement {
  const t = useT();
  return (
    <nav className="crumbs" aria-label={t('breadcrumb')}>
      {items.map(([label, href], i) => (
        <Fragment key={i}>
          {i > 0 ? <span aria-hidden="true">›</span> : null}
          {href ? <a href={href}>{label}</a> : <span aria-current="page">{label}</span>}
        </Fragment>
      ))}
    </nav>
  );
}

export function Empty({
  children,
  'aria-live': live,
}: {
  children: ReactNode;
  'aria-live'?: 'polite' | 'assertive';
}): ReactElement {
  return (
    <div className="empty" role={live ? 'status' : undefined} aria-live={live}>
      {children}
    </div>
  );
}

/** A sortable table over plain rows. */
export type Col<R> = {
  key: string;
  label: string;
  num?: boolean;
  sort?: (r: R) => string | number;
  render: (r: R) => ReactNode;
};
export function Table<R>({
  cols,
  rows,
  sort,
  onSort,
  rowKey,
  limit,
  onMore,
  moreLabel,
}: {
  cols: Col<R>[];
  rows: R[];
  sort?: { key: string; dir: 1 | -1 } | undefined;
  onSort?: ((key: string) => void) | undefined;
  rowKey: (r: R) => string;
  limit?: number | undefined;
  onMore?: (() => void) | undefined;
  moreLabel?: string | undefined;
}): ReactElement {
  const t = useT();
  // A table with header cells and no data cells announces headers that describe nothing (WCAG 1.3.1, G-126).
  if (!rows.length) return <Empty>{t('tableEmpty')}</Empty>;
  let sorted = rows;
  if (sort) {
    const col = cols.find((c) => c.key === sort.key);
    if (col?.sort) {
      const s = col.sort;
      sorted = rows.slice().sort((a, b) => {
        const va = s(a);
        const vb = s(b);
        if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sort.dir;
        return String(va).localeCompare(String(vb), undefined, { numeric: true }) * sort.dir;
      });
    }
  }
  const shown = limit ? sorted.slice(0, limit) : sorted;
  return (
    <Fragment>
      <div className="twrap" tabIndex={0} role="region" aria-label={t('tableRegion')}>
        <table className="t">
          <thead>
            <tr>
              {cols.map((c) => (
                <th
                  key={c.key}
                  scope="col"
                  className={c.num ? 'num' : undefined}
                  aria-sort={sort?.key === c.key ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}
                >
                  {c.sort && onSort ? (
                    <button type="button" onClick={() => onSort(c.key)}>
                      {c.label}
                      <span aria-hidden="true">{sort?.key === c.key ? (sort.dir > 0 ? ' ↑' : ' ↓') : ''}</span>
                    </button>
                  ) : (
                    c.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={rowKey(r)}>
                {cols.map((c) => (
                  <td key={c.key} className={c.num ? 'num' : undefined}>
                    {c.render(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {limit && sorted.length > limit && onMore ? (
        <div className="pager">
          <span>
            {shown.length} / {sorted.length}
          </span>
          <button type="button" className="btn" onClick={onMore}>
            {moreLabel}
          </button>
        </div>
      ) : null}
    </Fragment>
  );
}

export function useSort(initial: string): [{ key: string; dir: 1 | -1 }, (key: string) => void] {
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 }>({ key: initial, dir: 1 });
  return [sort, (key) => setSort((s) => ({ key, dir: s.key === key ? ((s.dir * -1) as 1 | -1) : 1 }))];
}

const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();
export function formatNumber(locale: string, n: number): string {
  let f = numberFormats.get(locale);
  if (!f) {
    f = new Intl.NumberFormat(locale);
    numberFormats.set(locale, f);
  }
  return f.format(n);
}
export function formatDate(locale: string, iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  let f = dateFormats.get(locale);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, { dateStyle: 'medium' });
    dateFormats.set(locale, f);
  }
  return f.format(d);
}
