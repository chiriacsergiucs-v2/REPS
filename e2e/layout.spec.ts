// Responsive and theme layout on the production build (WP-072; QG-16, QG-17; ui-tests.md §6 B5, §7): every route at
// the FLOW 05 widths 390 and 1280 px, in the light and the dark theme, has an h1, no horizontal page scroll and the
// theme's page background. Signed out every route is visited (most show sign-in); with the local stack the same pass
// runs signed in, where it also checks T-196 target sizes (24 × 24 CSS px) on every route. T-195 (320 px) is
// e2e/a11y-routes.spec.ts. The ui-tests.md browser checks with no T id (G-083) follow, signed out on every route and
// signed in with the local stack: A-10 targets of 44 × 44 px under `pointer: coarse` at 390 px, A-11 200 % zoom at
// 1280 px (a 640 × 400 CSS px viewport at device scale 2) with no horizontal scroll, A-12 reduced motion (every
// computed transition and animation lasts 0 s, the dialog and the toast included), and T-04 screenshots of seven
// screens in light and dark at 390 and 1280 px, saved as files for the CI artifact (nothing is compared). G-076: the
// import preview SCR-053 at 390 px is one card per row and the page does not scroll sideways (local stack).
import { mkdirSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import {
  giveConsentByKeyboard,
  MAILPIT,
  movingElements,
  overflow,
  signInByKeyboard,
  smallTargets,
} from './support/a11y.ts';
import { ROUTE_PATHS } from './support/routes.ts';
import { dismissRecall } from './support/screen-checks.ts';
import { choose, freshEmail, giveConsent, signIn, signInHere } from './support/stack.ts';
import { pageBackground, TRANSPARENT } from './support/theme.ts';

/** T-04 output; CI uploads it as the `theme-screens` artifact (.github/workflows/ci.yml, S5). */
const SHOT_DIR = process.env.REPS_THEME_SHOTS_DIR ?? 'reports/theme-screens';

const WIDTHS = [390, 1280] as const;
const THEMES = ['light', 'dark'] as const;

async function visitAll(page: Page, signedIn: boolean): Promise<string[]> {
  const problems: string[] = [];
  for (const theme of THEMES) {
    await page.emulateMedia({ colorScheme: theme });
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ROUTE_PATHS) {
        await page.goto(path.replace(/^\//, ''));
        await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
        const where = `${path} ${width} px ${theme}`;
        const over = await overflow(page);
        if (over > 0) problems.push(`${where}: ${over} px horizontal overflow`);
        const background = await pageBackground(page);
        if (background.token === TRANSPARENT || background.actual !== background.token)
          problems.push(`${where}: background ${background.actual}, --surface-100 ${background.token}`);
        if (signedIn) for (const small of await smallTargets(page)) problems.push(`${where}: target ${small}`);
      }
    }
  }
  return problems;
}

test('T-194 B5 every route signed out at 390 and 1280 px, light and dark: h1, no horizontal scroll, theme background', async ({
  page,
}) => {
  test.setTimeout(240_000);
  expect(await visitAll(page, false)).toEqual([]);
});

test.describe('signed in (local stack)', () => {
  test.skip(!MAILPIT, 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)');

  test('T-194 T-196 every route signed in at 390 and 1280 px, light and dark: no horizontal scroll, targets ≥ 24 px', async ({
    page,
  }) => {
    test.setTimeout(480_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('');
    await signInByKeyboard(page, `layout-${Date.now().toString(36)}@example.test`);
    await giveConsentByKeyboard(page);
    await expect(page).toHaveURL(/\/REPS\/jurnal$/);
    expect(await visitAll(page, true)).toEqual([]);
  });
});

/** Visits every route and collects what `check` reports there. */
async function eachRoute(page: Page, check: (where: string) => Promise<string[]>): Promise<string[]> {
  const problems: string[] = [];
  for (const path of ROUTE_PATHS) {
    await page.goto(path.replace(/^\//, ''));
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    problems.push(...(await check(path)));
  }
  return problems;
}

/** A-10: a phone with a touch screen at 390 px, where `pointer: coarse` matches (checked, so the test is not vacuous). */
async function coarsePage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await page.goto('');
  expect(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)).toBe(true);
  return page;
}

const coarseCheck = (page: Page) => async (path: string) =>
  (await smallTargets(page, 44, true)).map((small) => `${path}: target ${small}`);

/** A-11: 200 % browser zoom of a 1280 × 800 window is a 640 × 400 CSS px viewport at device scale 2. */
async function zoomedPage(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 640, height: 400 }, deviceScaleFactor: 2 });
  return context.newPage();
}

const zoomCheck = (page: Page) => async (path: string) => {
  const over = await overflow(page);
  return over > 0 ? [`${path}: ${over} px horizontal overflow at 200 % zoom`] : [];
};

const motionCheck = (page: Page) => async (path: string) =>
  (await movingElements(page)).map((moving) => `${path}: ${moving}`);

test('A-10 every route signed out at 390 px under pointer: coarse: no target under 44 × 44 px', async ({ browser }) => {
  const page = await coarsePage(browser);
  expect(await eachRoute(page, coarseCheck(page))).toEqual([]);
});

test('A-11 every route signed out at 1280 px with 200 % zoom: no horizontal scroll', async ({ browser }) => {
  const page = await zoomedPage(browser);
  expect(await eachRoute(page, zoomCheck(page))).toEqual([]);
});

test('A-12 every route signed out with reduced motion: every transition and animation lasts 0 s', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.setViewportSize({ width: 390, height: 800 });
  expect(await eachRoute(page, motionCheck(page))).toEqual([]);
});

test.describe('ui-tests.md browser checks signed in (local stack)', () => {
  test.skip(!MAILPIT, 'needs the local stack: run through scripts/with-local-stack.mjs (CI S5)');

  test('A-10 every route signed in at 390 px under pointer: coarse: no target under 44 × 44 px', async ({
    browser,
  }) => {
    test.setTimeout(240_000);
    const page = await coarsePage(browser);
    await page.goto('');
    await signInByKeyboard(page, freshEmail('coarse'));
    await giveConsentByKeyboard(page);
    await expect(page).toHaveURL(/\/REPS\/jurnal$/);
    expect(await eachRoute(page, coarseCheck(page))).toEqual([]);
  });

  test('A-11 every route signed in at 1280 px with 200 % zoom: no horizontal scroll', async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await zoomedPage(browser);
    await signIn(page, freshEmail('zoom'));
    expect(await eachRoute(page, zoomCheck(page))).toEqual([]);
  });

  test('A-12 every route, the exercise dialog and the "Set șters" toast signed in with reduced motion: nothing moves', async ({
    page,
  }) => {
    test.setTimeout(240_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, freshEmail('motion'));
    await dismissRecall(page);
    const problems = await eachRoute(page, motionCheck(page));

    await page.goto('antrenamente');
    await page.getByRole('button', { name: 'Începe antrenamentul' }).click();
    await page.getByRole('button', { name: 'Adaugă exercițiu' }).click();
    const picker = page.getByRole('dialog', { name: 'Alege exercițiul' });
    await expect(picker).toBeVisible();
    problems.push(...(await motionCheck(page)('dialog')));
    await picker.getByRole('textbox', { name: 'Caută sau scrie un nume' }).fill('Ramat cu bara');
    await picker.getByRole('button', { name: 'Creează „Ramat cu bara”' }).click();
    await page.getByRole('textbox', { name: 'Greutate' }).fill('30');
    await choose(page, 'Unitate', 'kg');
    await page.getByRole('textbox', { name: 'Repetări' }).fill('8');
    await page.getByRole('button', { name: 'Salvează setul' }).click();
    await expect(page.getByText('30 kg × 8').first()).toBeVisible();
    // An Undo toast stays on its screen until the next change (D-342).
    await page.getByRole('button', { name: 'Șterge setul' }).click();
    await expect(page.getByRole('status').getByText('Set șters')).toBeVisible();
    problems.push(...(await motionCheck(page)('toast')));
    expect(problems).toEqual([]);
  });

  test('G-076 B5 SCR-053 import preview at 390 px: one card per row with the table labels, no horizontal scroll', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 390, height: 844 });
    await signIn(page, freshEmail('g076'));
    await dismissRecall(page);
    await page.goto('cont/import');
    // A long unbroken sixth cell: the card wraps it instead of widening the page (design-system.md §3).
    const csv = `03/04/2026;Genuflexiuni;60;kg;5;${'x'.repeat(120)}\n04/04/2026;Genuflexiuni;62,5;kgs?;5;nota\n`;
    await page
      .getByLabel('Alege fișierul CSV')
      .setInputFiles({ name: 'antrenamente.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
    await choose(page, 'Separator de coloane', 'punct și virgulă');
    await choose(page, 'Ordinea datei', 'zi-lună-an');
    await choose(page, 'Separator zecimal', 'virgulă, 37,5');
    // UIAC-SCR050-03 in the browser: the raw rows scroll in their own region, never the page.
    await expect(page.getByRole('region', { name: 'Primele rânduri, așa cum sunt în fișier' })).toBeVisible();
    expect(await overflow(page)).toBe(0);
    await page.getByRole('button', { name: 'Continuă' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Ce conține fiecare coloană' })).toBeVisible();
    const column = (field: string, n: number) =>
      page.getByRole('combobox', { name: field, exact: true }).selectOption({ label: `Coloana ${n}` });
    await column('Data', 1);
    await column('Exercițiul', 2);
    await column('Greutatea', 3);
    await choose(page, 'Unitatea', 'dintr-o coloană');
    await column('Unitatea', 4);
    await column('Repetările', 5);
    await page.getByRole('button', { name: 'Continuă' }).click();
    await choose(page, 'Genuflexiuni', 'Exercițiu nou „Genuflexiuni”');
    await page.getByRole('button', { name: 'Continuă' }).click();
    await expect(page.getByRole('heading', { level: 2, name: 'Previzualizare' })).toBeVisible();
    const cards = page.getByRole('list', { name: 'Previzualizare' }).locator(':scope > li');
    await expect(cards).toHaveCount(2);
    await expect(page.getByRole('table')).toHaveCount(0);
    for (const label of ['Rând', 'Celule originale', 'Interpretare', 'Stare'])
      await expect(cards.first().getByText(label, { exact: true })).toBeVisible();
    // Each card fits the viewport and the page does not scroll sideways.
    for (const box of await cards.evaluateAll((items) => items.map((i) => i.getBoundingClientRect().right)))
      expect(box).toBeLessThanOrEqual(390);
    expect(await overflow(page)).toBe(0);
  });

  test('T-04 seven screens in light and dark at 390 and 1280 px are saved as screenshots', async ({ browser }) => {
    test.setTimeout(300_000);
    mkdirSync(SHOT_DIR, { recursive: true });
    const saved: string[] = [];
    const capture = async (page: Page, screen: string): Promise<void> => {
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
      for (const theme of ['light', 'dark'] as const) {
        await page.emulateMedia({ colorScheme: theme });
        for (const width of [390, 1280] as const) {
          await page.setViewportSize({ width, height: width === 390 ? 844 : 800 });
          const file = `${SHOT_DIR}/${screen}-${theme}-${width}.png`;
          await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
          saved.push(file);
        }
      }
      await page.emulateMedia({ colorScheme: 'light' });
      await page.setViewportSize({ width: 390, height: 844 });
    };
    const viewport = { width: 390, height: 844 };
    const trainer = await (await browser.newContext({ viewport })).newPage();
    const client = await (await browser.newContext({ viewport })).newPage();

    // Trainer: an invitation for the client.
    await signIn(trainer, freshEmail('t04-trainer'));
    await dismissRecall(trainer);
    await trainer.goto('conexiuni/invita');
    await trainer.getByLabel('Numele tău, așa cum îl vede clientul').fill('Alex');
    await trainer.getByLabel('Etichetă privată pentru client').fill('Ana');
    await trainer.getByRole('button', { name: 'Creează invitația' }).click();
    const link = await trainer.getByLabel('Link de invitație').inputValue();

    // Client: SCR-032, then accept with workouts shared.
    await client.goto(link);
    await signInHere(client, freshEmail('t04-client'));
    await expect(client.getByRole('heading', { level: 1, name: 'Invitație de la Alex' })).toBeVisible();
    await capture(client, 'SCR-032');
    await client.getByRole('checkbox', { name: 'Partajez antrenamentele' }).check();
    await client.getByRole('button', { name: 'Accept invitația' }).click();
    await giveConsent(client);
    await expect(client).toHaveURL(/\/REPS\/jurnal$/);
    await dismissRecall(client);

    // Client: SCR-012 filled in, then SCR-011 with the entry.
    await client.goto('mancare');
    await expect(client).toHaveURL(/\/REPS\/mancare\/\d{4}-\d{2}-\d{2}$/);
    const day = client.url();
    await client.getByRole('button', { name: 'Adaugă mâncare' }).click();
    await client.getByRole('link', { name: 'Introdu valorile de pe etichetă' }).click();
    await client.getByRole('textbox', { name: 'Denumire (opțional)' }).fill('Iaurt natural');
    await client.getByRole('textbox', { name: 'Valoarea energetică de pe etichetă' }).fill('60');
    await choose(client, 'Unitate', 'kcal');
    await choose(client, 'La ce se referă valoarea de pe etichetă', 'la 100 g');
    await client.getByRole('textbox', { name: 'Porția mâncată' }).fill('150');
    await expect(client.getByRole('status', { name: 'Energia porției' })).toHaveText('90 kcal');
    await capture(client, 'SCR-012');
    await client.getByRole('button', { name: 'Adaugă în jurnal' }).click();
    await expect(client).toHaveURL(day);
    await expect(client.getByText('Energie înregistrată 90 kcal · 1 intrare · acoperire neconfirmată')).toBeVisible();
    await capture(client, 'SCR-011');

    // Client: SCR-021 with one set, then finish.
    await client.goto('antrenamente');
    await client.getByRole('button', { name: 'Începe antrenamentul' }).click();
    await client.getByRole('button', { name: 'Adaugă exercițiu' }).click();
    const picker = client.getByRole('dialog', { name: 'Alege exercițiul' });
    await picker.getByRole('textbox', { name: 'Caută sau scrie un nume' }).fill('Ramat cu bara');
    await picker.getByRole('button', { name: 'Creează „Ramat cu bara”' }).click();
    await client.getByRole('textbox', { name: 'Greutate' }).fill('37,5');
    await choose(client, 'Unitate', 'kg');
    await client.getByRole('textbox', { name: 'Repetări' }).fill('8');
    await client.getByRole('button', { name: 'Salvează setul' }).click();
    await expect(client.getByText('37,5 kg × 8').first()).toBeVisible();
    await capture(client, 'SCR-021');
    await client.getByRole('button', { name: 'Încheie antrenamentul' }).click();
    await expect(client.getByRole('heading', { level: 1, name: /^Antrenament din / })).toBeVisible();

    // Client: SCR-010 and SCR-033.
    await client.goto('jurnal');
    await capture(client, 'SCR-010');
    await client.goto('conexiuni');
    await client.getByRole('link', { name: /Alex/ }).click();
    await expect(client.getByRole('heading', { level: 1, name: 'Partajare cu Alex' })).toBeVisible();
    await capture(client, 'SCR-033');

    // Trainer: SCR-044, the client's session.
    await trainer.goto('conexiuni');
    await trainer.getByRole('link', { name: /Ana/ }).click();
    await trainer.getByRole('link', { name: /Ramat cu bara/ }).click();
    await expect(trainer.getByText('37,5 kg × 8')).toBeVisible();
    await capture(trainer, 'SCR-044');

    expect(saved).toHaveLength(7 * 2 * 2);
  });
});
