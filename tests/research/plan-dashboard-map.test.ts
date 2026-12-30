// The rules of the plan dashboard's feature map and tree (docs/research/dashboard/app/src/map.ts; Task 902): which column
// a feature sits in, what it needs and unlocks, the request text for picked tasks, and the tree layout.
import { describe, expect, test } from 'vitest';
import {
  indexPlanning,
  type Epic,
  type Planning,
  type PlanningTask,
} from '../../docs/research/dashboard/app/src/data.ts';
import {
  branches,
  features,
  links,
  NODE,
  reach,
  requestText,
  screensOf,
  taskColumn,
  tree,
  waitsForAnswer,
  type Edge,
} from '../../docs/research/dashboard/app/src/map.ts';

const epic = (number: number, over: Partial<Epic> = {}): Epic => ({
  number,
  title: `Epic title ${number}`,
  summary: '',
  feature: null,
  questions: [],
  history: [],
  was: [],
  sourceFiles: [],
  ...over,
});

const task = (
  number: number,
  epicNumber: number,
  over: Partial<PlanningTask> & { after?: number[]; asks?: number[] } = {},
): PlanningTask => {
  const { after = [], asks = [], ...rest } = over;
  return {
    number,
    title: `Task title ${number}`,
    epic: epicNumber,
    alsoEpics: [],
    milestone: 'mvp',
    status: 'todo',
    needs: { questions: asks, tasks: after, legal: [], acceptance: [], tests: [] },
    evidence: '',
    history: [],
    was: [],
    excerpt: '',
    sourceFiles: [],
    ...rest,
  };
};

function planningOf(over: Partial<Planning>): Planning {
  return {
    meta: { generatedAt: '2026-12-22T00:00:00.000Z', head: 'test' },
    milestones: [],
    epics: [],
    tasks: [],
    questions: [],
    legal: [],
    legalFindings: null,
    map: { ready: [], next: [], screens: [] },
    web: { flows: [], missing: '', notReviewed: '' },
    ...over,
  };
}

const question = (number: number, status: 'open' | 'answered') => ({
  number,
  title: '',
  kind: 'decision' as const,
  status,
  answer: '',
  was: [],
  excerpt: '',
  sourceFiles: [],
});

describe('columns', () => {
  const planning = planningOf({
    epics: [1, 2, 3, 4, 5, 6].map((n) => epic(n)),
    tasks: [
      task(10, 1),
      task(11, 1, { status: 'done' }),
      task(20, 2, { status: 'in progress' }),
      task(30, 3),
      task(40, 4, { status: 'done' }),
      task(41, 4, { status: 'dropped' }),
      task(60, 6, { milestone: 'v1' }),
      task(61, 6),
    ],
    map: { ready: [10, 60], next: [20, 10], screens: [] },
  });
  const p = indexPlanning(planning);
  const columns = (milestone: string) => features(planning, p, milestone).map((f) => [f.epic.number, f.column]);

  test('a done or dropped task is done; ready wins over next; the rest is later', () => {
    expect(planning.tasks.map((t) => taskColumn(planning, t))).toEqual([
      'ready',
      'done',
      'next',
      'later',
      'done',
      'done',
      'ready',
      'later',
    ]);
  });

  test('a feature takes its furthest-along open task; no task at all is later; only closed tasks is done', () => {
    expect(columns('')).toEqual([
      [1, 'ready'],
      [2, 'next'],
      [3, 'later'],
      [4, 'done'],
      [5, 'later'],
      [6, 'ready'],
    ]);
  });

  test('a milestone keeps only its tasks and drops the features without one', () => {
    expect(columns('v1')).toEqual([[6, 'ready']]);
    expect(columns('mvp').find(([n]) => n === 6)).toEqual([6, 'later']);
    expect(columns('none')).toEqual([]);
  });
});

describe('needs, unlocks and waiting', () => {
  const planning = planningOf({
    epics: [1, 2, 3, 4].map((n) => epic(n)),
    tasks: [
      task(10, 1),
      task(12, 1),
      // Needs two tasks of epic 1, one of its own epic, a closed task of epic 4 and a task that does not exist.
      task(20, 2, { after: [10, 12, 21, 40, 999], asks: [1] }),
      task(21, 2),
      task(30, 3, { after: [20], asks: [2] }),
      task(31, 3, { after: [20], status: 'done', asks: [1] }),
      task(40, 4, { status: 'done' }),
    ],
    questions: [question(1, 'open'), question(2, 'answered')],
  });
  const p = indexPlanning(planning);

  test('only open tasks of other features are linked, each feature once', () => {
    expect(links(p, 2)).toEqual({ needs: [1], unlocks: [3] });
    expect(links(p, 1)).toEqual({ needs: [], unlocks: [2] });
    expect(links(p, 4)).toEqual({ needs: [], unlocks: [] });
  });

  test('a task waits only while it is open and one of its questions is not answered', () => {
    const waits = (n: number) => waitsForAnswer(p, p.task.get(n) as PlanningTask);
    expect([waits(20), waits(30), waits(31), waits(10)]).toEqual([true, false, false, false]);
  });
});

describe('request text', () => {
  const planning = planningOf({
    epics: [epic(1, { feature: 'F-001' }), epic(2)],
    tasks: [task(20, 2), task(3, 1), task(10, 1)],
    map: {
      ready: [],
      next: [],
      screens: [
        { id: 'SCR-001', name: 'Sign in', features: ['F-001'], design: 'drawn', code: 'built' },
        { id: 'SCR-002', name: 'Other', features: ['F-002'], design: 'drawn', code: 'built' },
      ],
    },
  });
  const p = indexPlanning(planning);

  test('build lists the known picked tasks in number order', () => {
    expect(requestText(planning, p, [20, 999, 3, 10], 'build')).toBe('implement tasks 3, 10, 20');
  });

  test('design names each feature once with its screens, or says there is none', () => {
    expect(requestText(planning, p, [20, 10, 3], 'design')).toBe(
      [
        'design tasks 3, 10, 20',
        '- Epic 1 Epic title 1 (F-001): SCR-001 Sign in (drawn)',
        '- Epic 2 Epic title 2: no screen in the UI inventory',
      ].join('\n'),
    );
    expect(screensOf(planning, epic(2))).toEqual([]);
  });

  test('nothing known picked gives no text', () => {
    expect(requestText(planning, p, [], 'build')).toBe('');
    expect(requestText(planning, p, [999], 'design')).toBe('');
  });
});

describe('tree', () => {
  const build = (epics: number[], tasks: PlanningTask[]) => {
    const planning = planningOf({ epics: epics.map((n) => epic(n)), tasks });
    return features(planning, indexPlanning(planning), '');
  };
  const chain = () =>
    build(
      [1, 2, 3, 4, 5, 6, 7],
      [
        task(10, 1),
        task(20, 2, { after: [10] }),
        task(21, 2, { after: [10] }),
        // Needs epic 1 directly and through epic 2: it sits right of the deeper one.
        task(30, 3, { after: [10, 20] }),
        task(40, 4),
        task(50, 5),
        task(60, 6, { after: [50] }),
        task(70, 7, { status: 'done' }),
      ],
    );

  test('one branch per pair of features, none for its own or closed tasks', () => {
    expect(branches(chain())).toEqual([
      [1, 2],
      [1, 3],
      [2, 3],
      [5, 6],
    ]);
  });

  test('rounds go right, groups stack largest first, features without a link are loose, closed ones are left out', () => {
    const layout = tree(chain());
    const at = new Map(layout.nodes.map((n) => [n.f.epic.number, n]));
    const x = (n: number) => at.get(n)?.x;
    const step = NODE.width + NODE.gapX;
    expect([x(1), x(2), x(3), x(5), x(6)]).toEqual([0, step, 2 * step, 0, step]);
    expect(layout.loose.map((f) => f.epic.number)).toEqual([4]);
    expect(at.size).toBe(5);
    // The second group starts one tree gap below the first.
    expect(at.get(5)?.y).toBeGreaterThanOrEqual((at.get(1)?.y ?? 0) + NODE.height + NODE.gapY + NODE.gapTree);
    expect(layout.width).toBe(2 * step + NODE.width);
    expect(layout.height).toBeGreaterThanOrEqual((at.get(6)?.y ?? 0) + NODE.height);
  });

  test('a loop between features is cut where it closes and every feature is still placed', () => {
    const layout = tree(build([1, 2], [task(10, 1, { after: [20] }), task(20, 2, { after: [10] })]));
    expect(layout.nodes.map((n) => n.f.epic.number).sort()).toEqual([1, 2]);
    expect(new Set(layout.nodes.map((n) => n.x))).toEqual(new Set([0, NODE.width + NODE.gapX]));
  });

  test('nothing open gives an empty canvas', () => {
    expect(tree([])).toEqual({ nodes: [], edges: [], loose: [], width: 0, height: 0 });
  });

  test('reach follows the branches one way, ends in a loop and never holds its start', () => {
    const edges: Edge[] = [
      [1, 2],
      [2, 3],
      [3, 1],
      [4, 2],
    ];
    expect([...reach(edges, 1, 'down')].sort()).toEqual([2, 3]);
    expect([...reach(edges, 2, 'up')].sort()).toEqual([1, 3, 4]);
    expect([...reach(edges, 0, 'down')]).toEqual([]);
  });
});
