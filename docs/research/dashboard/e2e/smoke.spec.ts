import { expect, test } from '@playwright/test';

for (const width of [390, 1280]) {
  test(`standalone plan dashboard at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto('./#/');
    await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Spațiu de lucru', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Switch to English' }).click();
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    const nav = page.getByRole('navigation', { name: 'Sections' });
    for (const name of ['Competitors', 'Proposals', 'Roadmap', 'Decisions', 'Trust', 'Workspace', 'Home']) {
      const link = nav.getByRole('link', { name, exact: true });
      await link.click();
      await expect(link).toHaveAttribute('aria-current', 'page');
      await expect(page.getByRole('main').getByRole('heading', { level: 1 })).toBeVisible();
    }
    await page.goto('./#/workspace');
    await expect(page.getByRole('heading', { name: 'Workspace', level: 1 })).toBeVisible();
    expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(width);
    const before = await page.locator('html').getAttribute('data-theme');
    await page.getByRole('button', { name: /^Theme:/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', before === 'dark' ? 'light' : 'dark');
  });
}

test('published plan and normalized source snapshot share the same source revision', async ({ request }) => {
  const plan = await request.get('./data/plan.json');
  const workspace = await request.get('./data/workspace.json');
  expect(plan.ok()).toBe(true);
  expect(workspace.ok()).toBe(true);
  const p = (await plan.json()) as { meta: { head: string } };
  const s = (await workspace.json()) as { revision: string; items: unknown[]; queue: unknown[] };
  expect(s.revision).toMatch(/^[a-f0-9]{40}$/);
  expect(s.revision.startsWith(p.meta.head)).toBe(true);
  expect(s.items.length).toBeGreaterThan(0);
  expect(s.queue.length).toBeGreaterThan(0);
});

test('DP-01 shows its dated UI screenshots on the delivery item', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('./#/workspace');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByRole('link', { name: 'DP-01 Private planning foundation and shared store' }).click();
  await expect(page).toHaveURL(/#\/workspace\/delivery\/DP-01$/);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: /^DP-01 / })).toBeVisible();
  const evidence = page.getByRole('region', { name: 'Screenshots' });
  await expect(evidence.locator('time')).toHaveAttribute('datetime', '2026-12-13');
  await expect(evidence.getByRole('link', { name: 'fe627a1' })).toHaveAttribute('href', /\/commit\/fe627a1[a-f0-9]+$/);
  const images = evidence.getByRole('img');
  await expect(images).toHaveCount(3);
  for (const [index, screen] of ['workspace', 'decisions', 'decision-detail'].entries()) {
    const image = images.nth(index);
    await expect(image).toHaveAttribute('src', new RegExp(`/2026-12-13-fe627a1/${screen}\\.png$`));
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(1440);
  }
  expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(390);
});

test('DP-02 WS-T-09-01 WS-T-09-02 WS-T-09-04 WS-T-08-05 WS-T-12-01 restore filters, follow related records, return focus, reset counts', async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 900 });
  const response = await request.get('./data/workspace.json');
  const snapshot = (await response.json()) as { items: { key: string }[] };
  const total = new Set(snapshot.items.map((item) => item.key)).size;
  await page.goto('./#/workspace?kind=task&kind=proposal&q=PF-001&sort=id%3Aasc');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  const search = page.getByRole('searchbox', { name: 'Search source records' });
  await expect(search).toHaveValue('PF-001');
  const opener = page.getByRole('button', { name: /^PF-001 / }).first();
  await opener.click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByRole('heading', { name: /^PF-001/ })).toBeFocused();
  await drawer.getByRole('button', { name: 'PF-003', exact: true }).click();
  await expect(drawer.getByRole('heading', { name: /^PF-003/ })).toBeFocused();
  await drawer.getByRole('button', { name: 'Previous record' }).click();
  await expect(drawer.getByRole('heading', { name: /^PF-001/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(opener).toBeFocused();
  await expect(search).toHaveValue('PF-001');
  // G-120: Close returned with history.back, so Forward reopens the last record and Back leaves it again.
  await page.goForward();
  await expect(drawer.getByRole('heading', { name: /^PF-001/ })).toBeVisible();
  await page.goBack();
  await expect(drawer).toHaveCount(0);
  await expect(search).toHaveValue('PF-001');
  await page.goForward();
  await drawer.getByRole('button', { name: 'Close record' }).click();
  await expect(drawer).toHaveCount(0);
  await expect(page).toHaveURL(/q=PF-001/);
  await expect(page).not.toHaveURL(/item=/);
  await page.getByRole('button', { name: 'Reset filters' }).click();
  await expect(search).toHaveValue('');
  await expect(page.getByText('Milestones (10)', { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: `Matching records ${total} / ${total}` })).toBeVisible();
  // WS-T-09-04: closing a record opened far down the list returns to the same scroll position.
  const deep = page
    .getByRole('main')
    .getByRole('button', { name: /^CAT-\d+ / })
    .nth(40);
  await deep.scrollIntoViewIfNeeded();
  // Leave the row mid-screen, so focusing it alone would land on a different position.
  await page.evaluate(() => window.scrollBy(0, 300));
  await expect(deep).toBeInViewport();
  const scrolled = await page.evaluate(() => window.scrollY);
  expect(scrolled).toBeGreaterThan(0);
  // Open with the keyboard: a pointer click lets Playwright scroll the row first.
  await deep.evaluate((element) => element.focus({ preventScroll: true }));
  await page.keyboard.press('Enter');
  await expect(drawer).toBeVisible();
  // Move the page while the drawer is open, so only the app's restore can bring it back.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.keyboard.press('Escape');
  await expect(drawer).toHaveCount(0);
  await expect(deep).toBeFocused();
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - scrolled)).toBeLessThanOrEqual(2);

  await page.goto('./#/workspace?item=proposal%3APF-001');
  await expect(drawer.getByRole('heading', { name: /^PF-001/ })).toBeFocused();
  for (const width of [320, 390, 768, 1024, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await drawer.evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(width);
    expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await expect(drawer.getByRole('link', { name: /ritm-feature-proposals/ })).toHaveAttribute(
    'href',
    /blob\/[a-f0-9]{40}\//,
  );
});

test('DP-02 shows source decision impact and distinguishes unavailable evidence from empty results', async ({
  page,
}) => {
  await page.goto('./#/workspace');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await page.getByText('Quick views', { exact: true }).click();
  await page.getByRole('link', { name: 'High decision impact' }).click();
  await expect(page).toHaveURL(/impact=multiple/);
  const decision = page
    .getByRole('main')
    .getByRole('button', { name: /^PA-\d+ / })
    .first();
  await decision.click();
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByText(/Distinct linked source items · \d+/)).toBeVisible();
  await drawer.getByRole('button', { name: 'Close record' }).click();

  for (const name of ['Needs approval', 'Blocked', 'High priority', 'Recently updated']) {
    await page.getByRole('link', { name, exact: true }).click();
    await expect(page.getByText('No confirmed matches in the available evidence.')).toBeVisible();
    await expect(page.getByText(/Evidence unavailable for this view/)).toBeVisible();
  }
  await page.reload();
  await expect(page.getByText('No confirmed matches in the available evidence.')).toBeVisible();
});

test('DP-02 keeps every Workspace control at least 44px tall on mobile (D-WS-39)', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 900 });
  await page.goto('./#/workspace?item=proposal%3APF-001');
  const drawer = page.getByRole('dialog');
  await expect(drawer.getByRole('heading', { name: /^PF-001/ })).toBeFocused();
  for (const details of await page.locator('details').all())
    await details.evaluate((el) => el.setAttribute('open', ''));
  const short = await page.evaluate(() =>
    [...document.querySelectorAll('main button, main select, main summary, main input, dialog button, dialog summary')]
      .map((control) => {
        // A checkbox's or radio's target is its whole label.
        const el = control.matches('[type=checkbox], [type=radio]') ? (control.closest('label') ?? control) : control;
        return { el, height: el.getBoundingClientRect().height };
      })
      .filter(({ el, height }) => height > 0 && height < 44 && el.getClientRects().length > 0)
      .map(({ el, height }) => `${el.outerHTML.slice(0, 80)} ${height}`),
  );
  expect(short).toEqual([]);
});

test('DP-05 WS-T-19 WS-T-19-05 opens the read-only progress view by keyboard and reflows at every width', async ({
  page,
}) => {
  await page.goto('./#/workspace');
  await page.getByRole('button', { name: 'Switch to English' }).click();
  const link = page.getByRole('link', { name: 'Verified progress: packages and tasks' });
  await link.focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/workspace\/progress$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Verified progress' })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Sections' }).getByRole('link', { name: 'Workspace' }),
  ).toHaveAttribute('aria-current', 'page');
  // WS-T-18: the published mapping carries its provenance; WS-T-19-03: unmapped stays a separate count.
  const mapping = page.getByRole('region', { name: 'PT→WP mapping' });
  await expect(
    mapping.getByRole('link', { name: /^docs\/research\/ritm-execution-traceability\.md@[a-f0-9]{7}$/ }).first(),
  ).toBeVisible();
  await expect(page.locator('.kpi', { hasText: 'Unmapped' })).toBeVisible();
  await expect(page.locator('.kpi', { hasText: 'Verified completion (lower bound)' })).toContainText('lower bound');
  const board = page.getByRole('region', { name: 'Status board (read only)' });
  await expect(board.getByRole('region', { name: 'App work packages (docs/backlog.md)' })).toBeVisible();
  expect(await page.locator('main').locator('button, input, select, textarea, [draggable="true"]').count()).toBe(0);

  for (const theme of ['dark', 'light']) {
    if ((await page.locator('html').getAttribute('data-theme')) !== theme)
      await page.getByRole('button', { name: /^Theme:/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    for (const width of [320, 390, 768, 1024, 1280, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.locator('body').evaluate((body) => body.scrollWidth)).toBeLessThanOrEqual(width);
    }
  }

  await page.setViewportSize({ width: 390, height: 900 });
  const short = await page.evaluate(() =>
    [...document.querySelectorAll('main summary, main .progress-card > a')]
      .map((el) => ({ el, height: el.getBoundingClientRect().height }))
      .filter(({ el, height }) => height > 0 && height < 44 && el.getClientRects().length > 0)
      .map(({ el, height }) => `${el.outerHTML.slice(0, 80)} ${height}`),
  );
  expect(short).toEqual([]);
  await page.getByRole('button', { name: 'Schimbă în română' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Progres verificat' })).toBeVisible();
});
