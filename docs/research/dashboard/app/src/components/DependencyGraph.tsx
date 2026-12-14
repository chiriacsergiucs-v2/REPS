// WS-17 dependency explorer: a hand-written SVG of one record's neighbourhood in the dependency register, with the
// records it depends on to the left and the records that depend on it to the right. Hard, soft and conditional edges
// differ in line pattern, weight and colour, and every node and the table below name the edge type in text. The SVG
// only draws lines (hidden from assistive technology); the nodes are buttons, so the graph is keyboard navigable.
// Long neighbourhoods are bounded (a few nodes per side until "Show all") and scroll inside the graph.
import { useEffect, useId, useRef, useState, type RefObject } from 'react';
import { edgeKinds, edgeStyle, type EdgeKind, type GraphNeighbour, type Neighbourhood } from '../dependencyGraph.ts';
import { fill } from './ReadinessBoard.tsx';

type Label = (key: string) => string;
type Side = 'prerequisites' | 'dependents';

/** Nodes drawn per side before "Show all"; the table always lists every edge. */
export const sideLimit = 12;
const row = 60;
const pad = 12;
// Column geometry in percent of the graph width: left nodes, centre node, right nodes.
const left = { from: 0, to: 28 };
const centre = { from: 36, to: 64 };
const right = { from: 72, to: 100 };

function EdgeSample({ kind }: { kind: EdgeKind }) {
  const style = edgeStyle[kind];
  return (
    <svg aria-hidden="true" focusable="false" width="40" height="12" className="dep-sample">
      <line
        x1="2"
        y1="6"
        x2="38"
        y2="6"
        stroke={style.colour}
        strokeWidth={style.width}
        strokeDasharray={style.dash || undefined}
      />
    </svg>
  );
}

function Node({
  neighbour,
  side,
  top,
  column,
  label,
  recentre,
}: {
  neighbour: GraphNeighbour;
  side: Side;
  top: number;
  column: { from: number; to: number };
  label: Label;
  recentre: (key: string) => void;
}) {
  const style = { top, left: `${column.from}%`, width: `${column.to - column.from}%` };
  const content = (
    <>
      <code>{neighbour.sourceId}</code>{' '}
      <span className="dep-badge" data-kind={neighbour.kind}>
        {label(`edge_${neighbour.kind}`)}
        {!neighbour.key && ` · ${label('edge_unresolved')}`}
      </span>
    </>
  );
  // A register reference the snapshot does not hold cannot be centred; the table names it in full.
  if (!neighbour.key) {
    return (
      <span className="dep-node" data-kind={neighbour.kind} style={style}>
        {content}
      </span>
    );
  }
  const key = neighbour.key;
  return (
    <button
      type="button"
      className="dep-node"
      data-kind={neighbour.kind}
      style={style}
      aria-label={`${neighbour.sourceId} ${label(`edge_${neighbour.kind}`)} · ${label(side === 'prerequisites' ? 'prerequisite' : 'dependent')} · ${label('recentre')}`}
      onClick={() => recentre(key)}
    >
      {content}
    </button>
  );
}

export function DependencyGraph({
  graph,
  label,
  open,
  recentre,
  focusRequest,
}: {
  graph: Neighbourhood;
  label: Label;
  open: (key: string) => void;
  recentre: (key: string) => void;
  /** Set by the Workspace when the owner asked for this graph from a card or a record, so focus moves to it. */
  focusRequest?: RefObject<boolean>;
}) {
  const id = useId();
  const centreKey = graph.centre.key;
  const [expanded, setExpanded] = useState<{ key: string; sides: ReadonlySet<Side> }>();
  const sides = expanded?.key === centreKey ? expanded.sides : new Set<Side>();
  const centreButton = useRef<HTMLButtonElement>(null);
  const moved = useRef(false);
  useEffect(() => {
    // After the owner moves to another record, keyboard focus follows to the new centre. A request from a card or the
    // record drawer is honoured on the next render even when the graph is already centred on that record (the drawer
    // closes and its focus would otherwise fall to the page body), so this runs after every render.
    if (moved.current || focusRequest?.current) centreButton.current?.focus();
    moved.current = false;
    if (focusRequest) focusRequest.current = false;
  });
  const move = (key: string) => {
    // A self-edge (or the centre's own row) does not move the graph: focus the centre and leave nothing pending.
    if (key === centreKey) {
      centreButton.current?.focus();
      return;
    }
    moved.current = true;
    recentre(key);
  };
  const shown = (side: Side) => (sides.has(side) ? graph[side] : graph[side].slice(0, sideLimit));
  const leftNodes = shown('prerequisites');
  const rightNodes = shown('dependents');
  const rows = Math.max(leftNodes.length, rightNodes.length, 1);
  const height = pad * 2 + rows * row;
  const middle = height / 2;
  const y = (index: number, count: number) => pad + ((rows - count) * row) / 2 + index * row + row / 2;
  const toggle = (side: Side) =>
    setExpanded({
      key: centreKey,
      sides: new Set(sides.has(side) ? [...sides].filter((entry) => entry !== side) : [...sides, side]),
    });
  const path = (kind: EdgeKind, from: [number, number], to: [number, number], key: string) => {
    const style = edgeStyle[kind];
    const bend = (from[0] + to[0]) / 2;
    return (
      <path
        key={key}
        d={`M ${from[0]} ${from[1]} C ${bend} ${from[1]}, ${bend} ${to[1]}, ${to[0]} ${to[1]}`}
        fill="none"
        stroke={style.colour}
        strokeWidth={style.width}
        strokeDasharray={style.dash || undefined}
        vectorEffect="non-scaling-stroke"
        data-kind={kind}
      />
    );
  };
  const title = graph.centre.title ?? label(graph.centre.kind);
  return (
    <section className="dep-explorer" aria-labelledby={id}>
      <h3 id={id}>{fill(label('graphLabel'), { id: graph.centre.sourceId })}</h3>
      <p className="muted">{label('graphNote')}</p>
      <div className="dep-legend">
        <span>{label('legend')}:</span>
        <ul>
          {edgeKinds.map((kind) => (
            <li key={kind}>
              <EdgeSample kind={kind} /> {label(kind)}
            </li>
          ))}
        </ul>
      </div>
      <div className="dep-headings">
        <p>{fill(label('prerequisites'), { count: graph.prerequisites.length })}</p>
        <p>{fill(label('dependents'), { count: graph.dependents.length })}</p>
      </div>
      <div className="actions">
        {(['prerequisites', 'dependents'] as const).map(
          (side) =>
            graph[side].length > sideLimit && (
              <button
                key={side}
                type="button"
                className="pill"
                aria-expanded={sides.has(side)}
                onClick={() => toggle(side)}
              >
                {sides.has(side)
                  ? `${label('showFewer')} · ${label(side === 'prerequisites' ? 'prerequisite' : 'dependent')}`
                  : `${fill(label('showAll'), { count: graph[side].length })} · ${label(side === 'prerequisites' ? 'prerequisite' : 'dependent')}`}
              </button>
            ),
        )}
      </div>
      <div className="dep-scroll">
        <div className="dep-graph" style={{ height }}>
          <svg
            className="dep-lines"
            aria-hidden="true"
            focusable="false"
            viewBox={`0 0 100 ${height}`}
            preserveAspectRatio="none"
            width="100%"
            height={height}
          >
            {leftNodes.map((node, index) =>
              path(node.kind, [left.to, y(index, leftNodes.length)], [centre.from, middle], `l${index}`),
            )}
            {rightNodes.map((node, index) =>
              path(node.kind, [centre.to, middle], [right.from, y(index, rightNodes.length)], `r${index}`),
            )}
          </svg>
          {leftNodes.map((node, index) => (
            <Node
              key={`l${index}`}
              neighbour={node}
              side="prerequisites"
              top={y(index, leftNodes.length) - row / 2 + 4}
              column={left}
              label={label}
              recentre={move}
            />
          ))}
          <button
            ref={centreButton}
            type="button"
            className="dep-node dep-centre"
            style={{ top: middle - row / 2 + 4, left: `${centre.from}%`, width: `${centre.to - centre.from}%` }}
            aria-label={`${graph.centre.sourceId} ${title} · ${label('centreRecord')} · ${label('openRecord')}`}
            onClick={() => open(centreKey)}
          >
            <code>{graph.centre.sourceId}</code> <span className="dep-title">{title}</span>
          </button>
          {rightNodes.map((node, index) => (
            <Node
              key={`r${index}`}
              neighbour={node}
              side="dependents"
              top={y(index, rightNodes.length) - row / 2 + 4}
              column={right}
              label={label}
              recentre={move}
            />
          ))}
        </div>
      </div>
      {(['prerequisites', 'dependents'] as const).map((side) => {
        const hidden = graph[side].length - shown(side).length;
        return hidden > 0 ? (
          <p key={side} className="muted">
            {label(side === 'prerequisites' ? 'prerequisite' : 'dependent')} ·{' '}
            {fill(label('notShown'), { count: hidden })}
          </p>
        ) : null;
      })}
      <div className="dep-table">
        <table className="t">
          <caption>{fill(label('edgeTable'), { id: graph.centre.sourceId })}</caption>
          <thead>
            <tr>
              <th scope="col">{label('direction')}</th>
              <th scope="col">{label('record')}</th>
              <th scope="col">{label('edgeType')}</th>
              <th scope="col">{label('sourceFile')}</th>
            </tr>
          </thead>
          <tbody>
            {(['prerequisites', 'dependents'] as const).flatMap((side) =>
              graph[side].map((node, index) => (
                <tr key={`${side}${index}`} data-kind={node.kind}>
                  <td>{label(side === 'prerequisites' ? 'prerequisite' : 'dependent')}</td>
                  <td>
                    {node.key ? (
                      <button type="button" className="pill" onClick={() => move(node.key as string)}>
                        {node.sourceId}
                      </button>
                    ) : (
                      `${node.sourceId} · ${label('unresolved')}`
                    )}
                  </td>
                  <td>{label(node.kind)}</td>
                  <td>
                    {node.sourcePaths.map((path) => (
                      <code key={path} className="dep-source">
                        {path}
                      </code>
                    ))}
                  </td>
                </tr>
              )),
            )}
            {graph.prerequisites.length + graph.dependents.length === 0 && (
              <tr>
                <td colSpan={4}>{label('noEdges')}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
