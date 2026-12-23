// One screen state checked in light and dark at the given widths: no horizontal page scroll (T-195), no target under
// 24 × 24 CSS px (T-196) and no axe-core violation (T-191; the context needs `bypassCSP`). The caller first asserts the
// landmark heading of the state, so an empty page cannot pass.
import { expect, type Page } from '@playwright/test';
import { axeViolations, overflow, smallTargets } from './a11y.ts';

export async function screenProblems(page: Page, screen: string, widths: readonly number[] = [320]): Promise<string[]> {
  const problems: string[] = [];
  for (const theme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme: theme });
    for (const width of widths) {
      await page.setViewportSize({ width, height: 800 });
      const where = `${screen} ${width} px ${theme}`;
      const over = await overflow(page);
      if (over > 0) problems.push(`${where}: ${over} px horizontal overflow`);
      for (const small of await smallTargets(page)) problems.push(`${where}: target ${small}`);
      for (const violation of await axeViolations(page)) problems.push(`${where}: ${violation}`);
    }
  }
  return problems;
}

/**
 * Closes the weekly recall dialog a new account meets right after sign-in. It waits for it, so it cannot open later over
 * a screen under test, and until it is gone, so the dismissal is saved before the next page load.
 */
export async function dismissRecall(page: Page): Promise<void> {
  const recall = page.getByRole('dialog').filter({ hasText: 'Vezi săptămâna' });
  await expect(recall).toBeVisible();
  expect(await smallTargets(page), 'weekly recall targets').toEqual([]);
  await recall.getByRole('button', { name: 'Închide' }).first().click();
  await expect(recall).toBeHidden();
}
