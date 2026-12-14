// WS-17 readiness board: the matching records in four computed lanes (Ready, Blocked, Needs decision, Unknown), each
// card with every blocker reason. The board is read-only (D-WS-23, D-WS-33): no card is draggable or movable by
// keyboard, and nothing here changes readiness, planning or execution status. It shows public source data and the
// readiness evidence the Workspace was given: on the public route, only what repository files state at the snapshot
// revision (G-132), each value with the paths that state it; every other check is Unknown.
import { useId, useMemo, useState } from 'react';
import { lanes, readinessBoard, type BoardCard, type Lane } from '../readinessBoard.ts';
import type { ListRow } from '../workspaceList.ts';

type Label = (key: string) => string;

/** Cards drawn per lane before "Show more"; the full lane count is always shown. */
export const laneStep = 25;

export function fill(template: string, values: Record<string, string | number>) {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => (name in values ? String(values[name]) : match));
}

/** Repository paths behind a reason or a pass, so the card shows where each value comes from. */
function Paths({ name, paths }: { name: string; paths: readonly string[] | undefined }) {
  if (!paths?.length) return null;
  return (
    <span className="board-source">
      {' '}
      · {name}:{' '}
      {paths.map((path) => (
        <code key={path}>{path}</code>
      ))}
    </span>
  );
}

function Card({
  card: { row, reasons },
  label,
  open,
  showGraph,
}: {
  card: BoardCard;
  label: Label;
  open: (key: string) => void;
  showGraph: (key: string) => void;
}) {
  const { item } = row;
  return (
    <li className="board-card" data-key={item.key}>
      <p className="board-card-title">
        <code>{item.sourceId}</code> <span>{item.title ?? label(item.kind)}</span>
      </p>
      <p className="muted">
        {label(item.kind)} · {fill(label('reasonCount'), { count: reasons.length })}
      </p>
      {reasons.length ? (
        <ul className="board-reasons">
          {reasons.map(({ label: reason, id, verified, decision, sources, registerPaths }, index) => (
            <li key={JSON.stringify([reason, id, index])} data-verified={verified}>
              <span className="board-reason">
                {label(reason)}
                {id && ` · ${id}`} · {label(verified ? 'blocked' : 'unknown')}
                {decision && id && ` · ${label('decisionReason')}`}
              </span>
              <Paths name={label('evidenceSource')} paths={sources} />
              <Paths name={label('sourceFile')} paths={registerPaths} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">{label('noReasons')}</p>
      )}
      {row.readiness.passed && (
        <ul className="board-passed">
          {row.readiness.passed.map(({ label: check, id, sources }) => (
            <li key={JSON.stringify([check, id])}>
              <span className="board-reason">
                {label(check)}
                {id && ` · ${id}`} · {label('verifiedPass')}
              </span>
              <Paths name={label('evidenceSource')} paths={sources} />
            </li>
          ))}
        </ul>
      )}
      <div className="actions">
        <button
          type="button"
          className="pill"
          aria-label={`${label('openRecord')} · ${item.sourceId}`}
          onClick={() => open(item.key)}
        >
          {label('openRecord')}
        </button>
        <button
          type="button"
          className="pill"
          aria-label={`${label('showGraph')} · ${item.sourceId}`}
          onClick={() => showGraph(item.key)}
        >
          {label('showGraph')}
        </button>
      </div>
    </li>
  );
}

function LaneSection({
  lane,
  cards,
  label,
  open,
  showGraph,
}: {
  lane: Lane;
  cards: BoardCard[];
  label: Label;
  open: (key: string) => void;
  showGraph: (key: string) => void;
}) {
  const id = useId();
  const [limit, setLimit] = useState(laneStep);
  const shown = cards.slice(0, limit);
  const remaining = cards.length - shown.length;
  return (
    <section className="board-lane panel" aria-labelledby={id} data-lane={lane}>
      <h3 id={id}>
        {label(lane)} ({cards.length})
      </h3>
      <p className="muted">{label(`lane_${lane}`)}</p>
      {cards.length === 0 ? (
        <p>{label('laneEmpty')}</p>
      ) : (
        <ul className="board-cards">
          {shown.map((card) => (
            <Card key={card.row.item.key} card={card} label={label} open={open} showGraph={showGraph} />
          ))}
        </ul>
      )}
      {remaining > 0 && (
        <button type="button" className="pill" onClick={() => setLimit((current) => current + laneStep)}>
          {fill(label('showMore'), { count: Math.min(laneStep, remaining), remaining })}
        </button>
      )}
    </section>
  );
}

export function ReadinessBoard({
  rows,
  kindOf,
  label,
  open,
  showGraph,
}: {
  rows: readonly ListRow[];
  kindOf: (key: string) => string | undefined;
  label: Label;
  open: (key: string) => void;
  showGraph: (key: string) => void;
}) {
  const board = useMemo(() => readinessBoard(rows, kindOf), [rows, kindOf]);
  return (
    <section className="board" aria-label={label('layout_board')}>
      <p className="muted">{label('boardNote')}</p>
      <div className="board-lanes">
        {lanes.map((lane) => (
          <LaneSection key={lane} lane={lane} cards={board[lane]} label={label} open={open} showGraph={showGraph} />
        ))}
      </div>
    </section>
  );
}
