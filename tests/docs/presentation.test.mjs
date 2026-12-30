// The presentation page at /REPS/dashboard/ (scripts/build-presentation.mjs) shows the plan with its status (owner
// decision 2026-12-30), carries no evidence or history, and never names its audience (owner instruction 2026-12-16).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { buildPresentation, HIDDEN_EPICS } from '../../scripts/build-presentation.mjs';
import { webFlows } from '../../scripts/lib/web-flows.mjs';

const html = buildPresentation('.');
const data = JSON.parse(/<script type="application\/json" id="data">\s*([\s\S]*?)\s*<\/script>/.exec(html)[1]);
const planning = JSON.parse(readFileSync('planning/tasks.json', 'utf8')).tasks;
const canvas = JSON.parse(readFileSync('docs/ui-inventory/drawings/canvas.json', 'utf8')).boards;

describe('presentation page', () => {
  test('never uses the word for its audience', () => {
    expect(html).not.toMatch(/investor|investitor/i);
  });

  test('embeds only number, title, epic and milestone of each task', () => {
    for (const task of data.tasks) expect(Object.keys(task).sort()).toEqual(['e', 'm', 'n', 't']);
    // The data block is the only place records are embedded (drawings may use role="status").
    const block = /<script type="application\/json" id="data">[\s\S]*?<\/script>/.exec(html)[0];
    expect(block).not.toMatch(/"(?:status|evidence|history)"/);
  });

  test('carries no evidence text and leaves dropped tasks and the tooling epics out', () => {
    for (const task of planning) {
      if (task.evidence.length > 30) expect(html).not.toContain(task.evidence.slice(0, 40));
    }
    const planned = planning.filter((task) => task.status !== 'dropped' && !HIDDEN_EPICS.has(task.epic));
    expect(data.tasks.map((task) => task.n)).toEqual(planned.map((task) => task.number));
  });

  test('shows the status per milestone and every web flow of the inventory', () => {
    const section = /<section class="pz-sec" id="stare"[\s\S]*?<\/section>/.exec(html)[0];
    const shown = planning.filter((task) => task.status !== 'dropped' && !HIDDEN_EPICS.has(task.epic));
    const done = shown.filter((task) => task.status === 'done').length;
    expect(section).toMatch(new RegExp(`<th scope="row">Toate</th><td>${done}</td>`));
    for (const flow of webFlows('.').flows) expect(section).toContain(flow.name.replace(/&/g, '&amp;'));
  });

  test('lists the four milestones in order, each with a Romanian description', () => {
    expect(data.milestones.map((m) => m.id)).toEqual(['mvp', 'pilot', 'v1', 'v2']);
    for (const m of data.milestones) expect(m.desc.length).toBeGreaterThan(10);
  });

  test('renders every artboard of the UI inventory, with no script inside a drawing', () => {
    const templates = html.match(/<template data-f="[^"]+">[\s\S]*?<\/template>/g) ?? [];
    expect(templates).toHaveLength(Object.keys(canvas).length);
    for (const template of templates) expect(template).not.toContain('<script');
    expect(data.boards).toHaveLength(Object.keys(canvas).length);
  });

  test('maps every drawn screen to its epics, so screens group by milestone', () => {
    const ids = [...new Set(data.boards.map((b) => b.id))];
    expect(Object.keys(data.screenEpics).sort()).toEqual(ids);
    const known = new Set(planning.map((t) => String(t.epic)));
    for (const epics of Object.values(data.screenEpics)) for (const e of epics) expect(known.has(String(e))).toBe(true);
    expect(html).toContain('id="shots"');
  });

  test('has the theme picker, the planner and the milestone-by-category table', () => {
    for (const id of ['stage', 'groups', 'plan', 'grid', 'shots']) expect(html).toContain(`id="${id}"`);
  });
});
