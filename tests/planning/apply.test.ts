// `pnpm plan:apply` (planning/README.md › Dashboard export, owner decision 2026-12-15): a valid export updates
// answers, milestone texts and tasks with a dated history entry; each malformed part is rejected with every problem
// listed and nothing written; `pick` is printed and changes nothing. Fixture stores only, never the real store.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyExport, fileText, pickText } from '../../scripts/planning/apply.mjs';

const needs = (questions: number[] = []) => ({ questions, tasks: [], legal: [], acceptance: [], tests: [] });
const task = (number: number, extra: Record<string, unknown> = {}) => ({
  number,
  title: `Task title ${number}`,
  epic: 1,
  milestone: 'mvp',
  status: 'todo',
  needs: needs(),
  evidence: '—',
  history: [],
  was: [],
  sources: [],
  ...extra,
});
const milestone = (id: string, order: number) => ({
  id,
  name: id.toUpperCase(),
  order,
  description: 'd',
  was: [],
  sources: [],
});
const store = () => ({
  milestones: [milestone('mvp', 1), milestone('pilot', 2), milestone('v1', 3), milestone('v2', 4)],
  epics: [
    { number: 1, title: 'Epic one', summary: '', feature: null, questions: [], history: [], was: [], sources: [] },
  ],
  tasks: [task(1), task(2, { needs: needs([1, 2]) })],
  questions: [
    { number: 1, title: 'Open question', kind: 'decision', status: 'open', answer: null, was: [], sources: [] },
    { number: 2, title: 'Done question', kind: 'action', status: 'answered', answer: 'old', was: [], sources: [] },
  ],
  legal: [],
});
const exp = (extra: Record<string, unknown> = {}) => ({
  kind: 'ritm-planning-export',
  version: 1,
  exportedAt: '2026-12-15T10:00:00.000Z',
  answers: [],
  milestones: [],
  tasks: [],
  pick: [],
  ...extra,
});
const DATE = '2026-12-20';

describe('plan:apply', () => {
  it('applies answers, milestone texts and task moves with a history entry', () => {
    const before = store();
    const r = applyExport(
      before,
      exp({
        answers: [{ question: 1, answer: 'Yes' }],
        milestones: [{ id: 'v1', name: 'Version one', description: 'New text' }],
        tasks: [{ task: 1, milestone: 'pilot', status: 'in progress' }],
      }),
      DATE,
    );
    expect(r.errors).toEqual([]);
    expect(r.store.questions[0]).toEqual({
      number: 1,
      title: 'Open question',
      kind: 'decision',
      status: 'answered',
      answer: 'Yes',
      answeredOn: DATE,
      was: [],
      sources: [],
    });
    expect(Object.keys(r.store.questions[0])).toEqual([
      'number',
      'title',
      'kind',
      'status',
      'answer',
      'answeredOn',
      'was',
      'sources',
    ]);
    expect(r.store.milestones[2]).toMatchObject({ id: 'v1', name: 'Version one', description: 'New text', order: 3 });
    expect(r.store.tasks[0]).toMatchObject({ milestone: 'pilot', status: 'in progress' });
    expect(r.store.tasks[0].history).toEqual([
      {
        date: DATE,
        note: 'Moved from milestone mvp to pilot; status changed from todo to in progress (plan:apply from the dashboard export)',
      },
    ]);
    expect(Object.keys(r.store.tasks[0])).toEqual(Object.keys(before.tasks[0] ?? {}));
    expect(r.changes).toHaveLength(3);
    expect(r.touched).toEqual(['milestones', 'tasks', 'questions']);
    expect(before.tasks[0]?.status).toBe('todo');
  });

  it('changes nothing for an export that repeats the current state', () => {
    const r = applyExport(
      store(),
      exp({ answers: [{ question: 2, answer: 'old' }], tasks: [{ task: 1, status: 'todo' }] }),
      DATE,
    );
    expect(r.errors).toEqual([]);
    expect(r.changes).toEqual([]);
    expect(r.store).toEqual(store());
  });

  it('prints the pick with open questions and changes nothing', () => {
    const r = applyExport(store(), exp({ pick: [2, 1] }), DATE);
    expect(r.store).toEqual(store());
    expect(pickText(r.pick)).toEqual([
      'implement tasks 2, 1',
      '- Task 2: Task title 2',
      '  - open Question 1: Open question',
      '- Task 1: Task title 1',
    ]);
  });

  it.each([
    ['a wrong kind', { kind: 'other' }, 'kind must be "ritm-planning-export", got "other"'],
    ['a wrong version', { version: 2 }, 'version must be 1, got 2'],
    ['an unknown field', { extra: true }, 'unknown field "extra"'],
    ['a list that is not a list', { tasks: {} }, 'tasks must be a list'],
    ['an unknown question', { answers: [{ question: 9, answer: 'x' }] }, 'answers[0]: question 9 does not exist'],
    ['an empty answer', { answers: [{ question: 1, answer: ' ' }] }, 'answers[0]: answer must be non-empty text'],
    [
      'a bad milestone id',
      { milestones: [{ id: 'v3', name: 'x' }] },
      'milestones[0]: milestone id "v3" is not one of mvp, pilot, v1, v2',
    ],
    [
      'an empty milestone entry',
      { milestones: [{ id: 'v1' }] },
      'milestones[0]: names neither a name nor a description',
    ],
    ['an unknown task', { tasks: [{ task: 99, status: 'done' }] }, 'tasks[0]: task 99 does not exist'],
    [
      'a bad task milestone',
      { tasks: [{ task: 1, milestone: 'later' }] },
      'tasks[0]: milestone "later" is not one of mvp, pilot, v1, v2',
    ],
    [
      'a bad task status',
      { tasks: [{ task: 1, status: 'blocked' }] },
      'tasks[0]: status "blocked" is not one of todo, in progress, partly done, done, dropped',
    ],
    [
      'a task listed twice',
      {
        tasks: [
          { task: 1, status: 'done' },
          { task: 1, status: 'todo' },
        ],
      },
      'tasks[1]: task 1 is listed twice',
    ],
    ['an unknown picked task', { pick: [7] }, 'pick[0]: task 7 does not exist'],
  ])('rejects %s and changes nothing', (_name, extra, message) => {
    const r = applyExport(store(), exp(extra), DATE);
    expect(r.errors).toContain(message);
    expect(r.store).toEqual(store());
    expect(r.changes).toEqual([]);
  });

  it('lists every problem at once', () => {
    const r = applyExport(store(), exp({ version: 3, tasks: [{ task: 50, status: 'x' }], pick: [0] }), DATE);
    expect(r.errors).toHaveLength(4);
  });

  it('writes nothing and exits 1 on a rejected export; writes 2-space JSON on a valid one', () => {
    const root = mkdtempSync(join(tmpdir(), 'plan-apply-'));
    mkdirSync(join(root, 'planning'));
    const s = store();
    for (const kind of ['milestones', 'epics', 'tasks', 'questions', 'legal'] as const)
      writeFileSync(join(root, 'planning', `${kind}.json`), fileText(kind, s[kind]));
    const before = readFileSync(join(root, 'planning', 'tasks.json'), 'utf8');
    const script = 'scripts/planning/apply.mjs';
    const bad = join(root, 'bad.json');
    writeFileSync(bad, JSON.stringify(exp({ tasks: [{ task: 1, status: 'nope' }] })));
    expect(() => execFileSync('node', [script, bad, '--root', root], { stdio: 'pipe' })).toThrow(/nothing written/);
    expect(readFileSync(join(root, 'planning', 'tasks.json'), 'utf8')).toBe(before);

    const good = join(root, 'good.json');
    writeFileSync(good, JSON.stringify(exp({ tasks: [{ task: 1, status: 'done' }], pick: [1] })));
    const out = execFileSync('node', [script, good, '--root', root, '--date', DATE], { encoding: 'utf8' });
    expect(out).toContain('implement tasks 1');
    const text = readFileSync(join(root, 'planning', 'tasks.json'), 'utf8');
    const tasks = JSON.parse(text).tasks;
    expect(text).toBe(`${JSON.stringify({ tasks }, null, 2)}\n`);
    expect(tasks[0].status).toBe('done');
  });
});
