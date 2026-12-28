// Global search over every planning record ("task 44", a title, an old id) and every research id: a combobox with arrow keys, Enter opens the active hit, Escape closes.
import { useEffect, useId, useState, type ReactElement } from 'react';
import { useApp, useT } from '../ctx.tsx';
import type { SearchHit } from '../data.ts';
import { to } from '../router.ts';

export function Search(): ReactElement {
  const { data } = useApp();
  const t = useT();
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const listId = useId();
  const needle = q.trim().toLowerCase();
  const hits = needle ? data.search.filter((h) => h.text.includes(needle)).slice(0, 30) : [];
  const expanded = open && needle !== '';
  const name = (h: SearchHit): string =>
    h.kind === 'task'
      ? t('taskN', { n: h.ref })
      : h.kind === 'epic'
        ? t('epicN', { n: h.ref })
        : h.kind === 'question'
          ? t('questionN', { n: h.ref })
          : h.kind === 'legal'
            ? t('legalN', { n: h.ref })
            : h.ref;
  const go = (path: string) => {
    window.location.hash = to(path);
    setQ('');
    setOpen(false);
  };
  const optionId = (i: number) => `${listId}-${i}`;
  useEffect(() => {
    if (expanded) document.getElementById(`${listId}-${active}`)?.scrollIntoView?.({ block: 'nearest' });
  }, [expanded, active, listId]);
  return (
    <div className="search">
      <input
        type="search"
        name="search"
        role="combobox"
        aria-expanded={expanded}
        aria-haspopup="listbox"
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded && hits[active] ? optionId(active) : undefined}
        aria-autocomplete="list"
        value={q}
        placeholder={t('searchPlaceholder')}
        aria-label={t('searchLabel')}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) => {
          setQ(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' && hits.length) {
            e.preventDefault();
            setActive((i) => (i + 1) % hits.length);
            setOpen(true);
          } else if (e.key === 'ArrowUp' && hits.length) {
            e.preventDefault();
            setActive((i) => (i - 1 + hits.length) % hits.length);
          } else if (e.key === 'Enter' && hits[active]) {
            e.preventDefault();
            go(hits[active].path);
          } else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {expanded ? (
        <ul id={listId} role="listbox" aria-label={t('searchLabel')}>
          {hits.length ? (
            hits.map((h, i) => (
              // The link is the option: an option may not hold another control (WCAG 4.1.2).
              <li key={h.path} role="presentation" className={i === active ? 'active' : undefined}>
                <a
                  id={optionId(i)}
                  role="option"
                  aria-selected={i === active}
                  href={to(h.path)}
                  tabIndex={-1}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => go(h.path)}
                  onMouseEnter={() => setActive(i)}
                >
                  <b translate="no">{name(h)}</b>
                  <span>{h.label.length > 110 ? `${h.label.slice(0, 109)}…` : h.label}</span>
                </a>
              </li>
            ))
          ) : (
            <li
              className="muted"
              role="option"
              aria-selected={false}
              aria-disabled="true"
              style={{ padding: '10px 12px' }}
            >
              {t('noMatch')}
            </li>
          )}
        </ul>
      ) : null}
    </div>
  );
}
