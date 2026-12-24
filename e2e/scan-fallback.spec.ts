// Task 334 (D-729 gap row): the scan fallback sheet (UI-145) in a real browser at phone and desktop width: an unknown and
// an unreadable code open it, no axe-core violation, no target under 24 × 24 CSS px and no horizontal scroll (T-191,
// T-195, T-196), and its two ways out keep the day of the scan. The camera and the code reader are stand-ins: headless
// Chromium has neither. The engine is injected, so the context needs `bypassCSP`.
import { expect, test } from '@playwright/test';
import { axeViolations, overflow, smallTargets } from './support/a11y.ts';
import { freshEmail, MAILPIT, NEEDS_STACK, signIn } from './support/stack.ts';

test.use({ bypassCSP: true });
test.skip(!MAILPIT, NEEDS_STACK);

const DAY = '2026-12-07';
const CASES = [
  // A valid EAN-13 that the empty catalog does not hold, and a value that is no trade-item code.
  { code: '4006381333931', body: 'Codul nu a fost găsit.' },
  { code: '12', body: 'Codul nu a putut fi citit.' },
];

for (const { code, body } of CASES) {
  test(`334 the fallback sheet for "${body}"`, async ({ page }) => {
    await page.addInitScript((value) => {
      Object.assign(window, {
        BarcodeDetector: class {
          detect = async () => [{ rawValue: value, format: 'ean_13' }];
        },
      });
      navigator.mediaDevices.getUserMedia = async () => {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        setInterval(() => context?.fillRect(0, 0, 10, 10), 50);
        return canvas.captureStream();
      };
    }, code);
    await signIn(page, freshEmail('scan'));
    const sheet = page.getByRole('dialog', { name: 'Scanarea nu a mers' });
    for (const width of [390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(`mancare/scaneaza?data=${DAY}`);
      await expect(sheet).toContainText(body);
      await expect.poll(() => sheet.evaluate((el) => el.getAnimations().length)).toBe(0);
      expect(await axeViolations(page), `${width} px`).toEqual([]);
      expect(await smallTargets(page), `${width} px`).toEqual([]);
      expect(await overflow(page), `${width} px`).toBeLessThanOrEqual(0);
    }
    await sheet.getByRole('button', { name: 'Caută un produs după nume' }).click();
    await expect(page).toHaveURL(new RegExp(`/mancare/cauta\\?data=${DAY}`));
    await page.goto(`mancare/scaneaza?data=${DAY}`);
    await sheet.getByRole('button', { name: 'Scrie valorile de pe etichetă' }).click();
    await expect(page).toHaveURL(new RegExp(DAY));
    await expect(sheet).toHaveCount(0);
  });
}
