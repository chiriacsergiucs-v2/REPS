// Screen capture for the Pages dashboard ("First screens"): the production build against the local stack, one new
// account that signs in by emailed code, logs a food day and a workout, and visits the main screens. It asserts only
// that each screen is reached; the PNGs and `screens.json` go to RITM_SCREENS_DIR, so the capture never runs in CI
// (the spec skips without that variable). Run: `node scripts/with-local-stack.mjs pnpm build`, then
// `RITM_SCREENS_DIR=docs/flow-08/screens node scripts/with-local-stack.mjs pnpm exec playwright test e2e/screens.capture.spec.ts`.
import { mkdirSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const MAILPIT = process.env.RITM_MAILPIT_URL ?? '';
const DIR = process.env.RITM_SCREENS_DIR ?? '';

test.skip(!DIR || !MAILPIT, 'capture only: set RITM_SCREENS_DIR and run through scripts/with-local-stack.mjs');
// A Romanian device: native date fields show the ro-RO order, as the participants' phones do (ADR-014).
test.use({ locale: 'ro-RO', timezoneId: 'Europe/Bucharest' });

const WIDTHS = [390, 1280] as const;
type Shot = { slug: string; caption: string; files: string[] };
const shots: Shot[] = [];

async function codeFor(email: string): Promise<string> {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const found = (await (
      await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    ).json()) as { messages: { ID: string }[] };
    const id = found.messages[0]?.ID;
    if (id) {
      const message = (await (await fetch(`${MAILPIT}/api/v1/message/${id}`)).json()) as { Text: string };
      const code = /\b(\d{6,10})\b/.exec(message.Text)?.[1];
      if (code) return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error('no code email arrived in the mail catcher');
}

/** Captures the current screen at each width, phone first; the page ends at 390 px. */
async function capture(page: Page, slug: string, caption: string): Promise<void> {
  const files: string[] = [];
  for (const width of [...WIDTHS].reverse()) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 800 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const file = `${String(shots.length + 1).padStart(2, '0')}-${slug}-${width}.png`;
    await page.screenshot({ path: `${DIR}/${file}`, animations: 'disabled' });
    files.unshift(file);
  }
  shots.push({ slug, caption, files });
}

async function choose(page: Page, group: string, option: string): Promise<void> {
  await page.getByRole('radiogroup', { name: group }).getByText(option, { exact: true }).click();
}

test('first screens for the dashboard', async ({ page }) => {
  test.setTimeout(120_000);
  mkdirSync(DIR, { recursive: true });
  await page.setViewportSize({ width: 390, height: 844 });
  const email = `ana-${Date.now().toString(36)}@example.test`;

  await page.goto('');
  await expect(page.getByRole('heading', { level: 1, name: 'Intră în cont sau creează unul' })).toBeVisible();
  await capture(page, 'sign-in', 'Sign-in by emailed code (SCR-001)');
  await page.getByLabel('Adresa de e-mail').fill(email);
  await page.getByRole('button', { name: 'Trimite codul' }).click();
  await page.getByLabel('Codul primit pe e-mail').fill(await codeFor(email));
  await page.getByRole('button', { name: 'Intră în cont' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Acord pentru datele de sănătate' })).toBeVisible();
  await capture(page, 'consent', 'Consent for health data before the first journal use (SCR-057)');
  await page.getByRole('button', { name: 'Sunt de acord' }).click();
  await expect(page).toHaveURL(/\/RitM\/jurnal$/);

  // Food: one label entry (60 kcal per 100 g × 150 g) and one energy-only entry.
  await page.goto('mancare');
  await expect(page).toHaveURL(/\/RitM\/mancare\/\d{4}-\d{2}-\d{2}$/);
  const day = page.url();
  await page.getByRole('button', { name: 'Adaugă mâncare' }).click();
  await page.getByRole('link', { name: 'Introdu valorile de pe etichetă' }).click();
  await page.getByRole('textbox', { name: 'Denumire (opțional)' }).fill('Iaurt natural');
  await page.getByRole('textbox', { name: 'Valoarea energetică de pe etichetă' }).fill('60');
  await choose(page, 'Unitate', 'kcal');
  await choose(page, 'La ce se referă valoarea de pe etichetă', 'la 100 g');
  await page.getByRole('textbox', { name: 'Porția mâncată' }).fill('150');
  await expect(page.getByRole('status', { name: 'Energia porției' })).toHaveText('90 kcal');
  await capture(page, 'food-label', 'Food entry from the label values (SCR-012)');
  await page.getByRole('button', { name: 'Adaugă în jurnal' }).click();
  await expect(page).toHaveURL(day);
  await page.getByRole('button', { name: 'Adaugă mâncare' }).click();
  await page.getByRole('link', { name: 'Doar energie' }).click();
  await page.getByRole('textbox', { name: 'Energie' }).fill('500');
  await choose(page, 'Unitate', 'kcal');
  await page.getByRole('checkbox', { name: 'Valoarea este pentru toată porția pe care am mâncat-o' }).check();
  await page.getByRole('button', { name: 'Adaugă în jurnal' }).click();
  await expect(page).toHaveURL(day);
  await expect(page.getByText('Energie înregistrată 590 kcal · 2 intrări · acoperire neconfirmată')).toBeVisible();
  await capture(page, 'food-day', 'Food day with recorded energy (SCR-011)');

  // Strength: one set, finished.
  await page.goto('antrenamente');
  await page.getByRole('button', { name: 'Începe antrenamentul' }).click();
  await page.getByRole('button', { name: 'Adaugă exercițiu' }).click();
  const picker = page.getByRole('dialog', { name: 'Alege exercițiul' });
  await picker.getByRole('textbox', { name: 'Caută sau scrie un nume' }).fill('Ramat cu bara');
  await picker.getByRole('button', { name: 'Creează „Ramat cu bara”' }).click();
  await page.getByRole('textbox', { name: 'Greutate' }).fill('37,5');
  await page.getByRole('radiogroup', { name: 'Unitate' }).getByText('kg', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Repetări' }).fill('8');
  await page.getByRole('button', { name: 'Salvează setul' }).click();
  await expect(page.getByText('37,5 kg × 8').first()).toBeVisible();
  await capture(page, 'workout-active', 'Workout in progress (SCR-021)');
  await page.getByRole('button', { name: 'Încheie antrenamentul' }).click();
  await expect(page.getByRole('heading', { level: 1, name: /^Antrenament din / })).toBeVisible();
  await capture(page, 'workout-session', 'Finished workout (SCR-022)');

  await page.goto('jurnal');
  await expect(page.getByRole('heading', { level: 1, name: 'Jurnal' })).toBeVisible();
  await capture(page, 'journal', 'Journal today (SCR-010)');

  await page.goto('antrenamente');
  await expect(page.getByRole('link', { name: /Ramat cu bara · 1 set/ })).toBeVisible();
  await capture(page, 'workouts', 'Workouts and history (SCR-020)');

  await page.getByRole('link', { name: 'Calendar' }).first().click();
  await expect(page.getByRole('button', { name: /: 1 antrenament$/ })).toBeVisible();
  await capture(page, 'calendar', 'Workout calendar (SCR-023)');

  await page.goto('conexiuni');
  await expect(page.getByRole('heading', { level: 1, name: 'Conexiuni' })).toBeVisible();
  await capture(page, 'connections', 'Connections with trainers and clients (SCR-030)');

  await page.goto('cont');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await capture(page, 'account', 'Account (SCR-002)');

  writeFileSync(`${DIR}/screens.json`, `${JSON.stringify(shots, null, 2)}\n`);
});
