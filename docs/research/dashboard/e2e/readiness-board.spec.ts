// WS-17 readiness board and dependency explorer on the public build (port 4174) with the full published dataset
// (WS-T-17, WS-T-17-01, WS-T-17-03, WS-T-17-04, browser half). The public route carries only the readiness evidence
// that repository files state at the build revision (G-132): with today's sources no task is Ready, 1 is Blocked,
// 245 Need a decision and 215 are Unknown (counts from the WS-17 build of PR #92; they move with the sources). Written
// for G-124: browser E2E is paused in CI and this spec was not run in the WS-17 pull request.
import { expect, test } from '@playwright/test';

for (const width of [390, 768, 1440]) {
  test(`DP-04 WS-T-17 board and graph at ${width}px without horizontal overflow`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('./#/');
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await page.goto('./#/workspace?kind=task&layout=board');
    const board = page.getByRole('region', { name: 'Readiness board' });
    await expect(board).toBeVisible();
    await expect(page.getByRole('region', { name: /^Unknown \(215\)$/ })).toBeVisible();
    await expect(page.getByRole('region', { name: /^Needs decision \(245\)$/ })).toBeVisible();
    await expect(page.getByRole('region', { name: /^Ready \(0\)$/ })).toBeVisible();
    expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(width);
    await page.getByRole('button', { name: 'Dependency graph · PT-001' }).click();
    const graph = page.getByRole('region', { name: 'Dependency graph of PT-001' });
    await expect(graph).toBeVisible();
    await expect(graph.getByRole('table', { name: 'Dependency edges of PT-001' })).toBeVisible();
    expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(width);
  });
}

test('DP-04 WS-T-17-03 the graph is keyboard navigable and its edge types differ in pattern', async ({ page }) => {
  await page.goto('./#/');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.goto('./#/workspace?layout=graph&focus=decision%3APA-005');
  const graph = page.getByRole('region', { name: 'Dependency graph of PA-005' });
  await expect(graph).toBeVisible();
  const patterns = await graph
    .locator('svg.dep-lines path')
    .evaluateAll((paths) => [
      ...new Set(paths.map((path) => `${path.dataset.kind}:${path.getAttribute('stroke-dasharray')}`)),
    ]);
  expect(new Set(patterns.map((entry) => entry.split(':')[0])).size).toBe(patterns.length);
  // The three edge kinds are told apart by line pattern, not colour alone: every legend sample has its own dash.
  const dashes = await graph
    .locator('.dep-legend svg line')
    .evaluateAll((lines) => lines.map((line) => line.getAttribute('stroke-dasharray') ?? 'solid'));
  expect(dashes).toHaveLength(3);
  expect(new Set(dashes).size).toBe(3);
  const node = graph.locator('button.dep-node:not(.dep-centre)').first();
  await node.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/focus=/);
  await expect(page.locator('button.dep-centre')).toBeFocused();
});

test('DP-04 WS-T-17-04 dragging a card changes no lane on the board', async ({ page }) => {
  await page.goto('./#/workspace?kind=task&layout=board');
  const unknown = page.getByRole('region', { name: /^Necunoscut \(215\)$/ });
  await expect(unknown).toBeVisible();
  expect(await page.locator('[draggable="true"]').count()).toBe(0);
  const card = unknown.locator('.board-card').first();
  await card.dragTo(page.getByRole('region', { name: /^Pregătit \(0\)$/ }));
  await expect(page.getByRole('region', { name: /^Pregătit \(0\)$/ })).toBeVisible();
  await expect(unknown).toBeVisible();
});
