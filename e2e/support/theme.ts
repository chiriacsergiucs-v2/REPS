// The page background against the theme token (Task 815). The shell paints `body` with `var(--surface-100)`
// (apps/web/src/ui-kit/tokens.css); the token's value comes from the design-system artifact through
// `@reps/tokens/web.css` and differs per theme, so the expectation is the token as the browser resolves it, not a literal.
import type { Page } from '@playwright/test';

/** The page's background colour and the colour `--surface-100` resolves to in the active theme. */
export async function pageBackground(page: Page): Promise<{ actual: string; token: string }> {
  return page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.backgroundColor = 'var(--surface-100)';
    document.body.append(probe);
    const token = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { actual: getComputedStyle(document.body).backgroundColor, token };
  });
}

/** An unset token resolves to transparent: the check then fails instead of comparing two empty values. */
export const TRANSPARENT = 'rgba(0, 0, 0, 0)';
