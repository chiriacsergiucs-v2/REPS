// The map as a branching tree: every open feature is a node, every branch is drawn, and selecting a node lights up the
// whole chain it opens and the chain it waits for. Drag to move, the buttons or Ctrl+wheel to zoom.
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactElement } from 'react';
import { useApp, useT } from '../ctx.tsx';
import type { CopyKey } from '../copy.ts';
import { useEdits } from '../edits.tsx';
import { NODE, reach, tree, type Column, type Feature } from '../map.ts';

const STATE: Record<Column, CopyKey> = { done: 'mapDone', ready: 'mapReady', next: 'mapNext', later: 'mapLater' };
const ZOOM = { min: 0.25, max: 1.5, step: 0.15 };
const clamp = (z: number) => Math.min(ZOOM.max, Math.max(ZOOM.min, z));

function Card({
  f,
  mark,
  opens,
  onSelect,
  style,
}: {
  f: Feature;
  mark: string;
  opens: number;
  onSelect: () => void;
  style?: { left: number; top: number; width: number; height: number };
}): ReactElement {
  const t = useT();
  const { edits, setPicks } = useEdits();
  const open = f.open.map((x) => x.number);
  const picked = open.filter((n) => edits.pick.includes(n)).length;
  return (
    <div
      className="tree-node"
      data-state={f.column}
      data-mark={mark || undefined}
      data-epic={f.epic.number}
      style={style}
    >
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
      <button type="button" aria-pressed={mark === 'selected'} title={f.epic.title} onClick={onSelect}>
        <span className="tree-title">{f.epic.title}</span>
        <span className="tree-sub">
          {t(STATE[f.column])}
          {opens ? ` · ${t('mapOpens', { n: opens })}` : ''}
          {mark === 'needs' ? ` · ${t('mapMarkNeeds')}` : ''}
          {mark === 'unlocks' ? ` · ${t('mapMarkUnlocks')}` : ''}
        </span>
      </button>
    </div>
  );
}

export function TreeView({
  all,
  selected,
  showDone,
  onSelect,
}: {
  all: Feature[];
  selected: number;
  showDone: boolean;
  onSelect: (epic: number) => void;
}): ReactElement {
  const t = useT();
  const { data } = useApp();
  const layout = useMemo(() => tree(all), [all]);
  const [zoom, setZoom] = useState(0.75);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null);
  const down = reach(layout.edges, selected, 'down');
  const up = reach(layout.edges, selected, 'up');
  const mark = (n: number): string =>
    !selected ? '' : n === selected ? 'selected' : down.has(n) ? 'unlocks' : up.has(n) ? 'needs' : 'other';
  const opens = useMemo(
    () => new Map(layout.nodes.map((n) => [n.f.epic.number, reach(layout.edges, n.f.epic.number, 'down').size])),
    [layout],
  );
  const at = new Map(layout.nodes.map((n) => [n.f.epic.number, n]));
  const lit = (a: number, b: number) =>
    (a === selected || down.has(a) || up.has(a)) && (b === selected || down.has(b) || up.has(b));

  // React's wheel listener is passive, so Ctrl+wheel (and pinch on a trackpad) needs its own.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom((z) => clamp(z * (e.deltaY < 0 ? 1.08 : 0.92)));
    };
    el.addEventListener('wheel', wheel, { passive: false });
    return () => el.removeEventListener('wheel', wheel);
  }, []);

  // Mouse drag pans; touch already scrolls the box.
  const start = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = box.current;
    if (!el || e.pointerType !== 'mouse' || (e.target as Element).closest('.tree-node')) return;
    drag.current = { x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop };
    el.setPointerCapture(e.pointerId);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>) => {
    const el = box.current;
    const from = drag.current;
    if (!el || !from) return;
    el.scrollLeft = from.left - (e.clientX - from.x);
    el.scrollTop = from.top - (e.clientY - from.y);
  };
  const stop = () => {
    drag.current = null;
  };

  const done = all.filter((f) => !f.open.length && f.tasks.length);
  const grid = (title: CopyKey, list: Feature[]) =>
    list.length ? (
      <>
        <h2>
          {t(title)} <span className="muted">{list.length}</span>
        </h2>
        <div className="tree-grid">
          {list.map((f) => (
            <Card
              key={f.epic.number}
              f={f}
              mark={mark(f.epic.number)}
              opens={0}
              onSelect={() => onSelect(f.epic.number)}
            />
          ))}
        </div>
      </>
    ) : null;

  return (
    <>
      <p className="toolbar">
        <button
          type="button"
          className="pill"
          aria-label={t('mapZoomOut')}
          onClick={() => setZoom((z) => clamp(z - ZOOM.step))}
        >
          −
        </button>
        <span className="muted small">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          className="pill"
          aria-label={t('mapZoomIn')}
          onClick={() => setZoom((z) => clamp(z + ZOOM.step))}
        >
          +
        </button>
        <span className="muted small">{t('mapTreeHint', { n: data.planning.map.ready.length })}</span>
      </p>
      <div
        ref={box}
        className="tree"
        role="region"
        aria-label={t('mapTree')}
        tabIndex={0}
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={stop}
        onPointerCancel={stop}
      >
        <div style={{ width: layout.width * zoom, height: layout.height * zoom }}>
          <div
            className="tree-canvas"
            style={{ width: layout.width, height: layout.height, transform: `scale(${zoom})` }}
          >
            <svg width={layout.width} height={layout.height} aria-hidden="true">
              {layout.edges.map(([a, b]) => {
                const from = at.get(a);
                const into = at.get(b);
                if (!from || !into) return null;
                const x1 = from.x + NODE.width;
                const y1 = from.y + NODE.height / 2;
                const x2 = into.x;
                const y2 = into.y + NODE.height / 2;
                const mid = x2 - NODE.gapX / 2;
                return (
                  <path
                    key={`${a}>${b}`}
                    data-mark={!selected ? undefined : lit(a, b) ? 'lit' : 'dim'}
                    d={`M${x1},${y1} C${mid},${y1} ${mid},${y2} ${x2},${y2}`}
                  />
                );
              })}
            </svg>
            {layout.nodes.map(({ f, x, y }) => (
              <Card
                key={f.epic.number}
                f={f}
                mark={mark(f.epic.number)}
                opens={opens.get(f.epic.number) ?? 0}
                onSelect={() => onSelect(f.epic.number)}
                style={{ left: x, top: y, width: NODE.width, height: NODE.height }}
              />
            ))}
          </div>
        </div>
      </div>
      {grid('mapLoose', layout.loose)}
      {showDone ? grid('mapDone', done) : null}
    </>
  );
}
