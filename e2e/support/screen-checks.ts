// One screen state checked in light and dark at the given widths: no horizontal page scroll (T-195), no target under
// 24 × 24 CSS px (T-196) and no axe-core violation (T-191; the context needs `bypassCSP`). The caller first asserts the
// landmark heading of the state, so an empty page cannot pass.
import { expect, type Locator, type Page } from '@playwright/test';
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
 * `screenProblems` for an open dialog. Crossing the sheet-to-dialog breakpoint restarts its entry animation, and a
 * half-faded button fails contrast, so each width is measured once the animation has finished.
 */
export async function dialogProblems(
  page: Page,
  dialog: Locator,
  screen: string,
  widths: readonly number[],
): Promise<string[]> {
  const problems: string[] = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(() => dialog.evaluate((el) => el.getAnimations({ subtree: true }).length)).toBe(0);
    problems.push(...(await screenProblems(page, screen, [width])));
  }
  return problems;
}
