// The planning views of the plan dashboard (planning/README.md › Dashboard export): the Milestones home, a Task page
// and the Questions page, rendered from the dataset build-data.mjs publishes; the export file has exactly the README
// format and carries only what was changed here.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, describe, expect, test, vi } from 'vitest';
import { App } from '../../../docs/research/dashboard/app/src/App.tsx';
import { readFindings } from '../../../docs/research/dashboard/app/src/views/Legal.tsx';
import { buildDataset, serveDataset, stubMatchMedia } from './dataset.ts';

type Rec = Record<string, unknown>;
const store = (name: string): Rec[] =>
  (JSON.parse(readFileSync(`planning/${name}.json`, 'utf8')) as Rec)[name] as Rec[];
const tasks = store('tasks');
const questions = store('questions');
const openQuestions = questions.filter((q) => q.status === 'open');
// The first three open questions by number: the store changes as the owner answers, so no number is hard-coded.
const [qa, qb, qc] = openQuestions.map((q) => q.number as number).sort((x, y) => x - y);

let dataDir = '';
beforeAll(() => {
  dataDir = buildDataset();
  stubMatchMedia();
}, 60_000);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '#/');
  window.localStorage.clear();
});

async function open(hash: string): Promise<HTMLElement> {
  window.history.replaceState(null, '', hash);
  serveDataset(dataDir);
  render(<App />);
  return screen.findByRole('heading', { level: 1 }, { timeout: 5000 });
}

/** Clicks the Export button and returns the downloaded file, parsed. */
async function download(button: HTMLElement): Promise<{ name: string; text: string }> {
  let blob: Blob | undefined;
  let name = '';
  Object.assign(URL, {
    createObjectURL: (b: Blob) => {
      blob = b;
      return 'blob:x';
    },
    revokeObjectURL: () => undefined,
  });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    name = this.download;
  });
  fireEvent.click(button);
  expect(blob).toBeDefined();
  return { name, text: await (blob as Blob).text() };
}

describe('Milestones (home)', () => {
  test('shows the four milestones with task counts by status and the open questions their tasks need', async () => {
    expect((await open('#/')).textContent).toBe('Etape');
    const main = screen.getByRole('main');
    for (const name of ['MVP', 'Pilot', 'V1', 'V2']) {
      const link = within(main).getByRole('link', { name });
      const card = link.closest('section') as HTMLElement;
      const id = name.toLowerCase();
      const own = tasks.filter((t) => t.milestone === id);
      expect(within(card).getByText(`${own.length} sarcini`)).toBeTruthy();
      const done = own.filter((t) => t.status === 'done').length;
      expect(within(card).getByRole('img', { name: `Gata: ${done} / ${own.length}` })).toBeTruthy();
      expect(within(card).getByText(/^\d+ întrebări deschise$/)).toBeTruthy();
    }
    expect(
      within(main).getByRole('link', { name: `Toate întrebările deschise (${openQuestions.length})` }),
    ).toBeTruthy();
  });
});

describe('Task page', () => {
  test('shows what the task needs, legal items as warnings, evidence, history and old ids in small text', async () => {
    const task = tasks.find((t) => t.number === 66) as Rec;
    expect((await open('#/sarcina/66')).textContent).toBe(`Sarcina 66 · ${String(task.title)}`);
    const main = screen.getByRole('main');
    expect(within(main).getByText(/Id-uri vechi: WP-092/).className).toBe('small');
    const questionsPanel = within(main)
      .getByRole('heading', { name: /^Întrebări \(\d+\)$/ })
      .closest('section');
    expect(within(questionsPanel as HTMLElement).getByRole('link', { name: /Întrebarea 47/ })).toBeTruthy();
    const warning = within(main).getByRole('note');
    expect(warning.textContent).toMatch(/Avertismente, nu blocaje/);
    expect(within(warning).getByRole('link', { name: /Legal 35/ })).toBeTruthy();
    for (const ref of ['AC-F018-07', 'T-072', 'T-159']) expect(within(main).getByText(ref)).toBeTruthy();
    expect(within(main).getByRole('link', { name: 'Sarcina 65' })).toBeTruthy();
  });

  test('an old id opens the record it became', async () => {
    expect((await open('#/WP-092')).textContent).toMatch(/^Sarcina 66 · /);
  });

  test('status, milestone and pick are kept locally and shown as a local change', async () => {
    await open('#/sarcina/66');
    const user = userEvent.setup();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Stare' }), 'in progress');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Etapa' }), 'v1');
    await user.click(screen.getByRole('checkbox', { name: 'Alege Sarcina 66' }));
    expect(screen.getAllByText('schimbat aici').length).toBeGreaterThan(0);
    expect(JSON.parse(window.localStorage.getItem('reps-planning-edits') ?? '{}')).toMatchObject({
      tasks: { 66: { status: 'in progress', milestone: 'v1' } },
      pick: [66],
    });
    expect(screen.getByRole('link', { name: /^Export/ }).textContent).toBe('Export2');
  });
});

describe('Questions page', () => {
  test('lists every open question and filters by milestone and kind', async () => {
    expect((await open('#/intrebari')).textContent).toBe('Întrebări deschise');
    const list = screen.getByRole('list', { name: 'Întrebări deschise' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(openQuestions.length);
    expect(screen.getByText(`${openQuestions.length} din ${questions.length} întrebări`)).toBeTruthy();
    fireEvent.change(screen.getByRole('combobox', { name: 'Tip' }), { target: { value: 'risk' } });
    // Each poll runs role queries over every open question (about 90 items, growing with the store); under CI load one
    // poll can take longer than waitFor's default 1 s, so the wait is sized for the list, not the assertion relaxed.
    await waitFor(
      () =>
        expect(within(screen.getByRole('list', { name: 'Întrebări deschise' })).getAllByRole('listitem')).toHaveLength(
          openQuestions.filter((q) => q.kind === 'risk').length,
        ),
      { timeout: 5000 },
    );
    expect(window.location.hash).toBe('#/intrebari?tip=risk');
  });

  test('answers typed in bulk export in the README format, with nothing that was not changed', async () => {
    await open('#/intrebari');
    const exportButtons = () => screen.getAllByRole('button', { name: /^Exportă/ });
    expect(exportButtons()[0]?.hasAttribute('disabled')).toBe(true);
    fireEvent.change(screen.getByRole('textbox', { name: `Răspunsul tău la întrebarea ${qb}` }), {
      target: { value: '  Yes, the client confirms the day.  ' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: `Răspunsul tău la întrebarea ${qa}` }), {
      target: { value: 'No prompt.' },
    });
    fireEvent.change(screen.getByRole('textbox', { name: `Răspunsul tău la întrebarea ${qc}` }), {
      target: { value: '   ' },
    });
    const button = exportButtons()[0] as HTMLElement;
    expect(button.textContent).toBe('Exportă (2 schimbări)');
    const { name, text } = await download(button);
    expect(name).toMatch(/^reps-planning-export-\d{4}-\d{2}-\d{2}-\d{2}-\d{2}-\d{2}\.json$/);
    const file = JSON.parse(text) as Rec;
    expect(Object.keys(file)).toEqual(['kind', 'version', 'exportedAt', 'answers', 'milestones', 'tasks', 'pick']);
    expect(file).toEqual({
      kind: 'reps-planning-export',
      version: 1,
      exportedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/) as unknown,
      answers: [
        { question: qa, answer: 'No prompt.' },
        { question: qb, answer: 'Yes, the client confirms the day.' },
      ],
      milestones: [],
      tasks: [],
      pick: [],
    });
  });

  test('the Export page shows the same file with picks, task changes and a renamed milestone', async () => {
    window.localStorage.setItem(
      'reps-planning-edits',
      JSON.stringify({
        answers: { [String(qa)]: 'No prompt.' },
        tasks: { 66: { status: 'todo' }, 44: { milestone: 'pilot' } },
        milestones: { v1: { name: 'Version 1' }, v2: { name: 'V2' } },
        pick: [45, 44, 44],
      }),
    );
    await open('#/export');
    const preview = JSON.parse(
      screen.getByRole('region', { name: 'Conținutul fișierului' }).querySelector('pre')?.textContent ?? '',
    ) as Rec;
    const v1 = (store('milestones').find((m) => m.id === 'v1') ?? {}) as Rec;
    expect(preview).toMatchObject({
      answers: [{ question: qa, answer: 'No prompt.' }],
      // Task 66 is already todo and V2 is already named V2: no change, so not exported.
      milestones: [{ id: 'v1', name: 'Version 1', description: v1.description }],
      tasks: [{ task: 44, milestone: 'pilot', status: 'done' }],
      pick: [44, 45],
    });
  });
});

describe('Legal page', () => {
  test('reads the legal check findings file and tells how to run the check', async () => {
    expect(readFindings(null)).toBeNull();
    expect(
      readFindings({ ranOn: '2026-12-15', findings: [{ probe: 'p', legal: 3, title: 'T', detail: 'D', task: 9 }] }),
    ).toEqual({ date: '2026-12-15', findings: [{ legal: 3, title: 'T', detail: 'D', probe: 'p', file: '', task: 9 }] });
    expect((await open('#/legal')).textContent).toBe('Legal și confidențialitate');
    expect(screen.getByText('pnpm legal:check')).toBeTruthy();
  });
});
