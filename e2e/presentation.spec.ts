// Task 700 (D-729 gap row): the interactions of the presentation page (scripts/presentation/page.template.html) in a
// real browser: the task picker moves a task between milestones and the counts and the table follow; the mode and
// surface switch change the theme of the drawn screens; the page works with storage blocked. The page is built by
// scripts/build-presentation.mjs from the repository's own planning data and opened from a temporary file; it uses no
// network, so nothing here needs the local stack.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

let dir = '';
let pageUrl = '';

test.beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), 'reps-presentation-'));
  const out = join(dir, 'index.html');
  execFileSync('node', ['scripts/build-presentation.mjs', out], { stdio: 'pipe' });
  pageUrl = pathToFileURL(out).href;
});

test.afterAll(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
});

/** Opens the first category of the planner and returns the first task's milestone select. */
async function firstPicker(page: Page) {
  await page.locator('#plan summary').first().click();
  const picker = page.locator('#plan details[open] select[data-n]').first();
  await expect(picker).toBeVisible();
  return picker;
}

function at<T>(list: readonly T[], index: number): T {
  const found = list.at(index);
  if (found === undefined) throw new Error(`no item ${index}`);
  return found;
}

/** The first listed task and a milestone other than its own to move it to. */
async function moveTarget(page: Page) {
  const picker = await firstPicker(page);
  const n = Number(await picker.getAttribute('data-n'));
  const ids = await picker
    .locator('option')
    .evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value));
  const from = await picker.inputValue();
  const to = ids.find((id) => id !== from);
  if (to === undefined) throw new Error('the picker offers one milestone only');
  return { picker, n, ids, from, to };
}

/** The task count of each milestone card, in order ("12 sarcini · 3 categorii" gives 12). */
async function counts(page: Page): Promise<number[]> {
  const texts = await page.locator('#ms .pz-count').allTextContents();
  return texts.map((text) => Number(/^(\d+) sarcini/.exec(text)?.[1]));
}

/** The milestone id of the table section a task number sits in. */
function tableMilestoneOf(page: Page, n: number): Promise<string | null> {
  return page.evaluate((task) => {
    let current: string | null = null;
    for (const row of Array.from(document.querySelectorAll('#grid tr'))) {
      if (row.classList.contains('ms')) current = row.id.replace('tabel-', '');
      else if (row.querySelector('td.n')?.textContent === String(task)) return current;
    }
    return null;
  }, n);
}

test('task picker: moving a task changes the milestone counts and the table, survives a reload, and resets', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(pageUrl);
  const { picker, n, ids, from, to } = await moveTarget(page);
  const before = await counts(page);
  expect(await tableMilestoneOf(page, n)).toBe(from);

  await picker.selectOption(to);
  const after = await counts(page);
  const fromIndex = ids.indexOf(from);
  const toIndex = ids.indexOf(to);
  expect(at(after, fromIndex)).toBe(at(before, fromIndex) - 1);
  expect(at(after, toIndex)).toBe(at(before, toIndex) + 1);
  expect(after.reduce((a, b) => a + b, 0)).toBe(before.reduce((a, b) => a + b, 0));
  expect(await tableMilestoneOf(page, n)).toBe(to);
  await expect(page.locator(`#plan select[data-n="${n}"]`)).toHaveValue(to);

  await page.reload();
  expect(await counts(page)).toEqual(after);
  expect(await tableMilestoneOf(page, n)).toBe(to);

  await page.getByRole('button', { name: 'Revino la gruparea inițială' }).click();
  expect(await counts(page)).toEqual(before);
  expect(await tableMilestoneOf(page, n)).toBe(from);
  expect(errors).toEqual([]);
});

test('task picker: the search narrows the list and says how many tasks are shown', async ({ page }) => {
  await page.goto(pageUrl);
  const total = await page.locator('#plan select[data-n]').count();
  const n = (await page.locator('#plan select[data-n]').first().getAttribute('data-n')) ?? '';
  await page.getByLabel('Caută').fill(`#${n}`);
  await expect(page.locator('#plan select[data-n]').first()).toHaveAttribute('data-n', n);
  expect(await page.locator('#plan select[data-n]').count()).toBeLessThan(total);
  await expect(page.locator('#plan-count')).toContainText('sarcini afișate');
});

test('theme picker and screen cards: the mode and surface switch change the page theme and the drawn screens', async ({
  page,
}) => {
  await page.goto(pageUrl);
  const labels = () => page.locator('#shots figcaption').allTextContents();
  await expect(page.locator('#shots figcaption').first()).toBeVisible();

  await page.getByRole('group', { name: 'Mod' }).getByRole('button', { name: 'Întunecat' }).click();
  await page.getByRole('group', { name: 'Suprafață' }).getByRole('button', { name: 'Solid' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#now')).toContainText('Întunecat · solid');
  await expect(page.getByRole('button', { name: 'Întunecat' })).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Solid' })).toHaveAttribute('aria-pressed', 'true');
  const dark = await labels();
  expect(dark.some((label) => label.endsWith('dark solid'))).toBe(true);

  await page.getByRole('group', { name: 'Mod' }).getByRole('button', { name: 'Luminos' }).click();
  await page.getByRole('group', { name: 'Suprafață' }).getByRole('button', { name: 'Sticlă' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('#now')).toContainText('Luminos · sticlă');
  const light = await labels();
  expect(light.some((label) => label.endsWith('light glass'))).toBe(true);
  expect(light).not.toEqual(dark);
  // The theme choice is kept for the next visit.
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await expect(page.locator('#now')).toContainText('Luminos · sticlă');
});

test('a moved task moves its screens: the cards are regrouped under the new milestone', async ({ page }) => {
  test.setTimeout(240_000); // every task is moved, and each move redraws the list
  await page.goto(pageUrl);
  const sections = () =>
    page.evaluate(() =>
      Array.from(document.querySelectorAll('#shots .pz-grp')).map((s) => s.querySelectorAll('figure').length),
    );
  const before = await sections();
  expect(before.reduce((a, b) => a + b, 0)).toBeGreaterThan(0);
  // Moving every task to the last milestone leaves the middle milestones with no screen.
  const ids = await page
    .locator('#plan select[data-n]')
    .first()
    .locator('option')
    .evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value));
  const last = at(ids, -1);
  await page.evaluate((target) => {
    // Each change redraws the list, so the next task is looked up again.
    for (;;) {
      const select = Array.from(document.querySelectorAll<HTMLSelectElement>('#plan select[data-n]')).find(
        (candidate) => candidate.value !== target,
      );
      if (!select) return;
      select.value = target;
      select.dispatchEvent(new Event('change', { bubbles: true }));
    }
  }, last);
  const after = await sections();
  expect(after.reduce((a, b) => a + b, 0)).toBe(before.reduce((a, b) => a + b, 0));
  // A screen with no task of its own stays in the first milestone; every other screen follows its tasks to the last.
  expect(after.at(-1)).toBeGreaterThan(at(before, -1));
  expect(after.slice(1, -1).every((count) => count === 0)).toBe(true);
});

test('the page works with storage blocked: no error, the picker and the switches still act', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
  });
  await page.goto(pageUrl);
  const { picker, to } = await moveTarget(page);
  const before = await counts(page);
  await picker.selectOption(to);
  const after = await counts(page);
  expect(after).not.toEqual(before);
  await page.getByRole('group', { name: 'Mod' }).getByRole('button', { name: 'Întunecat' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#shots figcaption').first()).toBeVisible();
  expect(errors).toEqual([]);
});
