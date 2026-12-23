// Strength recovery in a real browser on the production build against the local stack (G-033; ADR-010, D-426, BR-019,
// BR-021; the S2 halves are tests/ui/strength/strength-drafts.test.ts and find-it UIAC-SCR020-02, UIAC-SCR020-04):
// - T-022: the finish response is lost after the server committed (fetched, then the connection reset: M-net); after a
//   relaunch of the browser on the same profile, SCR-020 retries the finish automatically with the stored operation id
//   and the history holds one session.
// - T-075: with two sets in the draft, the page goes to the background (Chromium's frozen lifecycle state, hidden) and
//   returns: both sets are shown in order, in kg (M-idb: the real IndexedDB).
// - T-079: a discarded draft is not offered after a relaunch on the same profile.
// A relaunch closes the persistent browser context and opens a new one on the same profile directory, so the session
// and the device store survive as on a phone. Without a stack the spec is skipped, with the reason in the report.
import { chromium, expect, test, type BrowserContext, type Page } from '@playwright/test';
import { dismissRecall } from './support/screen-checks.ts';
import { choose, freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);

const FINISH = '**/rest/v1/rpc/strength_finish_session';

type Launched = { context: BrowserContext; page: Page };

/** Starts the browser on `profile` (a persistent context) and returns its first page at 390 px. */
async function launch(profile: string, baseURL: string): Promise<Launched> {
  const context = await chromium.launchPersistentContext(profile, { baseURL, viewport: { width: 390, height: 844 } });
  const page = context.pages()[0] ?? (await context.newPage());
  return { context, page };
}

/** Starts a workout and saves one set per entry, all of "Ramat cu bara" (SCR-024, SCR-021). */
async function logSets(page: Page, sets: { load: string; reps: string }[]): Promise<void> {
  await page.goto('antrenamente');
  await page.getByRole('button', { name: 'Începe antrenamentul' }).click();
  await expect(page).toHaveURL(/\/REPS\/antrenamente\/activ$/);
  await page.getByRole('button', { name: 'Adaugă exercițiu' }).click();
  const picker = page.getByRole('dialog', { name: 'Alege exercițiul' });
  await picker.getByRole('textbox', { name: 'Caută sau scrie un nume' }).fill('Ramat cu bara');
  await picker.getByRole('button', { name: 'Creează „Ramat cu bara”' }).click();
  for (const set of sets) {
    await page.getByRole('textbox', { name: 'Greutate' }).fill(set.load);
    await choose(page, 'Unitate', 'kg');
    await page.getByRole('textbox', { name: 'Repetări' }).fill(set.reps);
    await page.getByRole('button', { name: 'Salvează setul' }).click();
    await expect(page.getByText(`${set.load} kg × ${set.reps}`).first()).toBeVisible();
  }
}

/** The saved sets of the draft as listed, in order. */
async function listedSets(page: Page): Promise<string[]> {
  const rows = await page
    .getByRole('listitem')
    .filter({ hasText: / kg × \d+/ })
    .allTextContents();
  return rows.map((row) => /\d+(?:,\d+)? kg × \d+/.exec(row)?.[0] ?? row);
}

const operationOf = (body: unknown): string => (body as { p_operation_id: string }).p_operation_id;

test('T-022 a finish answer lost after commit is retried automatically after a relaunch; one session', async ({
  baseURL,
}) => {
  const profile = test.info().outputPath('profile');
  let { context, page } = await launch(profile, baseURL ?? '');
  await signIn(page, freshEmail('e2e-recover-finish'));
  await dismissRecall(page);
  await logSets(page, [{ load: '37,5', reps: '8' }]);

  // The server commits the session; its answer never reaches the app.
  let committed = 0;
  await page.route(
    FINISH,
    async (route) => {
      const response = await route.fetch();
      committed = response.status();
      await route.abort('connectionreset');
    },
    { times: 1 },
  );
  const first = page.waitForRequest(FINISH);
  await page.getByRole('button', { name: 'Încheie antrenamentul' }).click();
  const sentId = operationOf((await first).postDataJSON());
  await expect(page.getByText('Antrenamentul nu este confirmat încă. Este păstrat pe acest dispozitiv.')).toBeVisible();
  expect(committed).toBe(200);
  await context.close();

  // Relaunch on the same profile: SCR-020 retries the finish with the stored id, unasked.
  ({ context, page } = await launch(profile, baseURL ?? ''));
  const retried = page.waitForRequest(FINISH);
  await page.goto('antrenamente');
  expect(operationOf((await retried).postDataJSON())).toBe(sentId);
  await expect(page.getByRole('button', { name: 'Începe antrenamentul' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Ramat cu bara · 1 set/ })).toHaveCount(1);
  await expect(page.getByText('Antrenament neconfirmat')).toHaveCount(0);
  await context.close();
});

test('T-075 after the background and back, both draft sets are shown in order, in kg', async ({ page, context }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signIn(page, freshEmail('e2e-recover-bg'));
  await dismissRecall(page);
  await logSets(page, [
    { load: '37,5', reps: '8' },
    { load: '40', reps: '6' },
  ]);
  expect(await listedSets(page)).toEqual(['37,5 kg × 8', '40 kg × 6']);

  // To the background: hidden, then frozen as Chromium does for a background tab; then back.
  const cdp = await context.newCDPSession(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
  await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.getByRole('heading', { level: 1, name: 'Antrenament în desfășurare' })).toBeVisible();
  expect(await listedSets(page)).toEqual(['37,5 kg × 8', '40 kg × 6']);

  // A phone may also drop a background page; coming back loads it again from the device.
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Antrenament în desfășurare' })).toBeVisible();
  await expect.poll(() => listedSets(page)).toEqual(['37,5 kg × 8', '40 kg × 6']);
});

test('T-079 a discarded draft is not offered after a relaunch', async ({ baseURL }) => {
  const profile = test.info().outputPath('profile');
  let { context, page } = await launch(profile, baseURL ?? '');
  await signIn(page, freshEmail('e2e-recover-discard'));
  await dismissRecall(page);
  await logSets(page, [{ load: '30', reps: '10' }]);
  // A tap: the "Set 1 salvat" toast lets it through to the button and hides (G-112).
  await page.getByRole('button', { name: 'Renunță la antrenament' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Renunță la antrenament' }).click();
  await expect(page).toHaveURL(/\/REPS\/antrenamente$/);
  await context.close();

  ({ context, page } = await launch(profile, baseURL ?? ''));
  await page.goto('');
  await expect(page).toHaveURL(/\/REPS\/jurnal$/);
  await expect(page.getByRole('button', { name: 'Începe antrenamentul' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continuă antrenamentul' })).toHaveCount(0);
  await page.goto('antrenamente');
  await expect(page.getByRole('button', { name: 'Începe antrenamentul' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Continuă antrenamentul' })).toHaveCount(0);
  await expect(page.getByText('Niciun antrenament încheiat încă.')).toBeVisible();
  await context.close();
});
