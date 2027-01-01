// UI audit 2027-01-01 (PR #609): what jsdom cannot show, on the production build against the local stack. The workout's
// save and finish bar stays on screen while the page scrolls, a chart is drawn at its measured width (so its text is not
// scaled), Enter in a field of a sheet submits through the footer button, and on a touch screen opening the set form
// focuses its region, not a field, so no keyboard opens.
import { expect, test, type Page } from '@playwright/test';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.skip(!MAILPIT, NEEDS_STACK);
test.use({ viewport: { width: 390, height: 640 }, hasTouch: true, isMobile: true });

async function startWithExercise(page: Page, prefix: string): Promise<void> {
  await signIn(page, freshEmail(prefix));
  await page.goto('antrenamente');
  await page.getByRole('button', { name: 'Începe antrenamentul' }).click();
  await page.getByRole('button', { name: 'Adaugă exercițiu' }).click();
  const picker = page.getByRole('dialog', { name: 'Alege exercițiul' });
  await picker.getByRole('textbox', { name: 'Caută sau scrie un nume' }).fill('Ramat cu bara');
  await picker.getByRole('button', { name: 'Creează „Ramat cu bara”' }).click();
}

async function saveSet(page: Page): Promise<void> {
  await page.getByRole('textbox', { name: 'Greutate' }).fill('40');
  await page.getByRole('radiogroup', { name: 'Unitate' }).getByText('kg', { exact: true }).click();
  await page.getByRole('textbox', { name: 'Repetări' }).fill('8');
  await page.getByRole('button', { name: 'Salvează setul' }).click();
}

test('on a touch screen the opened set form holds the focus, not a field', async ({ page }) => {
  await startWithExercise(page, 'e2e-audit-touch');
  const form = page.getByRole('region', { name: 'Set nou: Ramat cu bara' });
  await expect(form).toBeFocused();
});

test('the save and finish bar stays on screen while scrolling, and the chart is not scaled', async ({ page }) => {
  await startWithExercise(page, 'e2e-audit-bar');
  for (let i = 1; i <= 6; i += 1) {
    await saveSet(page);
    await expect(page.getByText('40 kg × 8')).toHaveCount(i);
    if (i < 6) await page.getByRole('button', { name: 'Adaugă set' }).click();
  }
  await page.getByRole('button', { name: 'Adaugă set' }).click();
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true);
  const save = page.getByRole('button', { name: 'Salvează setul' });
  const finish = page.getByRole('button', { name: 'Încheie antrenamentul' });
  for (const top of [0, 200]) {
    await page.evaluate((y) => window.scrollTo(0, y), top);
    await expect(save).toBeInViewport({ ratio: 1 });
    await expect(finish).toBeInViewport({ ratio: 1 });
  }

  await finish.click();
  await expect(page).toHaveURL(/\/REPS\/antrenamente\/sesiune\/[0-9a-f-]{36}$/);
  await page.goto('istoric');
  const chart = page.locator('svg.chart__svg').first();
  await expect(chart).toBeVisible();
  // One unit of the drawing is one pixel of the screen.
  await expect
    .poll(() =>
      chart.evaluate((svg) => {
        const viewBox = (svg as unknown as SVGSVGElement).viewBox.baseVal.width;
        return Math.abs(svg.getBoundingClientRect().width - viewBox);
      }),
    )
    .toBeLessThan(1);
});

test('Enter in the minutes field of the activity sheet saves the activity', async ({ page }) => {
  await signIn(page, freshEmail('e2e-audit-enter'));
  await page.goto('antrenamente/activitate');
  await page.getByRole('button', { name: 'Adaugă activitate' }).click();
  const sheet = page.getByRole('dialog', { name: 'Activitate nouă' });
  await sheet.getByRole('textbox', { name: 'Tip de activitate' }).fill('Mers');
  const minutes = sheet.getByRole('textbox', { name: 'Durată, minute' });
  await minutes.fill('30');
  await minutes.press('Enter');
  await expect(page.getByText('Activitate salvată.')).toBeVisible();
  await expect(sheet).toHaveCount(0);
});
