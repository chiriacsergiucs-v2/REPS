// The feature map: one box per epic in four columns (done, ready now, unlocked next, later). Selecting a box marks and
// connects what it needs and unlocks; ticking builds one request from the picked tasks (the Export page's picks).
import { useLayoutEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { useApp, useT } from '../ctx.tsx';
import type { CopyKey } from '../copy.ts';
import { useEdits } from '../edits.tsx';
import { COLUMNS, features, links, requestText, screensOf, waitsForAnswer, type Column, type Feature } from '../map.ts';
import { replaceParams, to } from '../router.ts';
import { Panel } from '../components/ui.tsx';
import { EpicLink, TaskLink } from '../components/planning.tsx';
import { TreeView } from './Tree.tsx';

const TITLES: Record<Column, CopyKey> = { done: 'mapDone', ready: 'mapReady', next: 'mapNext', later: 'mapLater' };
type Mark = 'selected' | 'needs' | 'unlocks' | undefined;

function Box({ f, mark, onSelect }: { f: Feature; mark: Mark; onSelect: () => void }): ReactElement {
  const t = useT();
  const { data } = useApp();
  const { edits, setPicks } = useEdits();
  const open = f.open.map((x) => x.number);
  const picked = open.filter((n) => edits.pick.includes(n)).length;
  const waits = f.column === 'later' && f.open.some((x) => waitsForAnswer(data.p, x));
  return (
    <li className="map-box" data-mark={mark} data-epic={f.epic.number}>
      {open.length ? (
        <input
          type="checkbox"
          aria-label={t('mapPickFeature', { name: f.epic.title })}
          checked={picked === open.length}
          ref={(el) => {
            if (el) el.indeterminate = picked > 0 && picked < open.length;
          }}
          onChange={() => setPicks(open, picked < open.length)}
        />
      ) : null}
      <button type="button" aria-pressed={mark === 'selected'} onClick={onSelect}>
        {f.epic.title}
        <span className="muted small">
          {' '}
          {f.epic.feature ? `${f.epic.feature} · ` : ''}
          {t('mapCount', { open: open.length, n: f.tasks.length })}
          {waits ? ` · ${t('mapWaits')}` : ''}
          {mark === 'needs' ? ` · ${t('mapMarkNeeds')}` : ''}
          {mark === 'unlocks' ? ` · ${t('mapMarkUnlocks')}` : ''}
        </span>
      </button>
    </li>
  );
}

/** Lines from what the selected box needs to it, and from it to what it unlocks, between the boxes on screen. */
function Lines({ selected, needs, unlocks }: { selected: number; needs: number[]; unlocks: number[] }): ReactElement {
  const ref = useRef<SVGSVGElement>(null);
  const [paths, setPaths] = useState<string[]>([]);
  const key = `${selected}|${needs.join()}|${unlocks.join()}`;
  useLayoutEffect(() => {
    const map = ref.current?.parentElement;
    if (!map) return;
    const draw = () => {
      const base = map.getBoundingClientRect();
      const at = (n: number) => map.querySelector(`[data-epic="${n}"]`)?.getBoundingClientRect();
      const line = (from: number, into: number): string[] => {
        const a = at(from);
        const b = at(into);
        if (!a || !b) return [];
        const forward = a.left <= b.left;
        const x1 = (forward ? a.right : a.left) - base.left + map.scrollLeft;
        const x2 = (forward ? b.left : b.right) - base.left + map.scrollLeft;
        const y1 = a.top + a.height / 2 - base.top;
        const y2 = b.top + b.height / 2 - base.top;
        const mid = a.left === b.left ? x1 - 24 : (x1 + x2) / 2;
        return [`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`];
      };
      setPaths([...needs.flatMap((n) => line(n, selected)), ...unlocks.flatMap((n) => line(selected, n))]);
    };
    draw();
    window.addEventListener('resize', draw);
    // The side column opening or closing moves the boxes without resizing the window.
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(draw);
    observer?.observe(map);
    return () => {
      window.removeEventListener('resize', draw);
      observer?.disconnect();
    };
    // `key` stands for selected, needs and unlocks.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (
    <svg ref={ref} className="map-lines" width="100%" height="100%" aria-hidden="true">
      {paths.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

function Detail({ f, onClose }: { f: Feature; onClose: () => void }): ReactElement {
  const t = useT();
  const { data } = useApp();
  const { edits, togglePick } = useEdits();
  const { needs, unlocks } = links(data.p, f.epic.number);
  const screens = screensOf(data.planning, f.epic);
  const list = (title: CopyKey, epics: number[]) => (
    <>
      <h3>{t(title, { n: epics.length })}</h3>
      <ul className="rows">
        {epics.map((n) => (
          <li key={n}>
            <EpicLink n={n} />
          </li>
        ))}
      </ul>
    </>
  );
  return (
    <Panel title={f.epic.title} id="map-detail">
      <p>
        <EpicLink n={f.epic.number} />{' '}
        <button type="button" className="btn" onClick={onClose}>
          {t('mapClose')}
        </button>
      </p>
      {list('mapNeeds', needs)}
      {list('mapUnlocks', unlocks)}
      <h3>{t('mapTasks', { n: f.tasks.length })}</h3>
      <ul className="rows">
        {f.tasks.map((task) => (
          <li key={task.number} className="map-task">
            {task.status === 'done' || task.status === 'dropped' ? null : (
              <input
                type="checkbox"
                aria-label={t('mapPickTask', { n: task.number })}
                checked={edits.pick.includes(task.number)}
                onChange={() => togglePick(task.number)}
              />
            )}
            <span className="grow">
              <TaskLink n={task.number} /> {task.title}
              {waitsForAnswer(data.p, task) ? <span className="chip">{t('mapWaits')}</span> : null}
            </span>
          </li>
        ))}
      </ul>
      <h3>{t('mapScreens', { n: screens.length })}</h3>
      <ul className="rows">
        {screens.map((s) => (
          <li key={s.id}>
            <span className="grow">
              {s.id} {s.name}
            </span>
            <span className="muted small">{t('mapScreenState', { design: s.design, code: s.code })}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function Request(): ReactElement | null {
  const t = useT();
  const { data } = useApp();
  const { edits, setPicks } = useEdits();
  const [kind, setKind] = useState<'build' | 'design'>('build');
  const [note, setNote] = useState<CopyKey | null>(null);
  const text = requestText(data.planning, data.p, edits.pick, kind);
  if (!text) return null;
  const copy = () => {
    Promise.resolve()
      .then(() => navigator.clipboard.writeText(text))
      .then(() => setNote('mapCopied'))
      .catch(() => setNote('mapCopyFailed'));
  };
  return (
    <Panel title={t('mapRequest', { n: edits.pick.length })}>
      <div className="map-panel">
        <p className="toolbar">
          {(['build', 'design'] as const).map((k) => (
            <button
              key={k}
              type="button"
              className="pill"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                setNote(null);
              }}
            >
              {t(k === 'build' ? 'mapBuild' : 'mapDesign')}
            </button>
          ))}
          <button type="button" className="btn" onClick={copy}>
            {t('mapCopy')}
          </button>
          <button type="button" className="btn" onClick={() => setPicks(edits.pick, false)}>
            {t('mapClear')}
          </button>
          <span role="status">{note ? t(note) : ''}</span>
        </p>
        <textarea readOnly value={text} aria-label={t('mapRequest', { n: edits.pick.length })} />
      </div>
    </Panel>
  );
}

export function MapView({ params }: { params: URLSearchParams }): ReactElement {
  const t = useT();
  const { data, lang } = useApp();
  const asList = params.get('vedere') === 'lista';
  const stage = params.get('etapa') ?? 'all';
  const milestone = stage === 'all' ? '' : stage;
  const selected = Number(params.get('f')) || 0;
  const showDone = params.get('gata') === '1';
  const set = (patch: Record<string, string>) => replaceParams({ ...Object.fromEntries(params), ...patch });
  const all = useMemo(() => features(data.planning, data.p, milestone), [data, milestone]);
  const current = all.find((f) => f.epic.number === selected);
  const { needs, unlocks } = current ? links(data.p, selected) : { needs: [], unlocks: [] };
  const mark = (n: number): Mark =>
    n === selected ? 'selected' : needs.includes(n) ? 'needs' : unlocks.includes(n) ? 'unlocks' : undefined;
  return (
    <div className="story">
      <h1>{t('mapTitle')}</h1>
      <p className="lead">{t('mapLead')}</p>
      <p className="small muted">{t('mapStored')}</p>
      <p className="toolbar">
        {[...data.planning.milestones.map((m) => [m.id, m.name]), ['all', t('mapAll')]].map(([id, name]) => (
          <a
            key={id}
            className="btn"
            href={to('/harta', { etapa: id as string, vedere: asList ? 'lista' : '' })}
            aria-current={stage === id ? 'true' : undefined}
          >
            {name}
          </a>
        ))}
      </p>
      <p className="toolbar">
        {(['', 'lista'] as const).map((v) => (
          <button
            key={v}
            type="button"
            className="pill"
            aria-pressed={asList === (v === 'lista')}
            onClick={() => set({ vedere: v })}
          >
            {t(v ? 'mapList' : 'mapTree')}
          </button>
        ))}
        {asList ? null : (
          <button
            type="button"
            className="pill"
            aria-pressed={showDone}
            onClick={() => set({ gata: showDone ? '' : '1' })}
          >
            {t('mapShowDone', { n: all.filter((f) => f.column === 'done').length })}
          </button>
        )}
      </p>
      <div className="map-layout">
        <div className="map-main">
          {asList ? (
            <div className="map">
              {current ? (
                <Lines key={`${lang}|${stage}|${showDone}`} selected={selected} needs={needs} unlocks={unlocks} />
              ) : null}
              {COLUMNS.map((column) => {
                const boxes = all.filter((f) => f.column === column);
                const hidden = column === 'done' && !showDone;
                return (
                  <section key={column} aria-label={t(TITLES[column])}>
                    <h2>
                      {t(TITLES[column])} <span className="muted">{boxes.length}</span>
                    </h2>
                    {column === 'done' ? (
                      <p>
                        <button
                          type="button"
                          className="pill"
                          aria-pressed={showDone}
                          onClick={() => set({ gata: showDone ? '' : '1' })}
                        >
                          {t('mapShowDone', { n: boxes.length })}
                        </button>
                      </p>
                    ) : null}
                    <ul className="map-col">
                      {(hidden ? boxes.filter((f) => mark(f.epic.number)) : boxes).map((f) => (
                        <Box
                          key={f.epic.number}
                          f={f}
                          mark={mark(f.epic.number)}
                          onSelect={() => set({ f: String(f.epic.number) })}
                        />
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>
          ) : (
            <TreeView all={all} selected={selected} showDone={showDone} onSelect={(n) => set({ f: String(n) })} />
          )}
        </div>
        <div className="map-side">
          {current ? <Detail f={current} onClose={() => set({ f: '' })} /> : null}
          <Request />
        </div>
      </div>
    </div>
  );
}
