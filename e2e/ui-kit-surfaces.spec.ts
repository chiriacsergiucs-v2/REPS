// Tasks 891 and 893 (D-729 gap rows): the built stylesheet of the kit in a real browser. As in
// dashboard-layout.spec.ts, the page is the sign-in screen of the production build and the markup is the one the kit
// components render (same class names), so no account is needed. WeekStrip (CMP-220) has no screen that renders it yet.
import { expect, test, type Page } from '@playwright/test';

/** Replaces the body with a card, a banner, a dialog and a week strip with a logged and a goal day. */
async function mountKit(page: Page): Promise<void> {
  // The default surface is outline (ADR-055): glass is chosen on the device, as the account screen does.
  await page.addInitScript(() => localStorage.setItem('reps-appearance', JSON.stringify({ surface: 'glass' })));
  await page.goto('');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => {
    const make = (tag: string, className: string, text = ''): HTMLElement => {
      const el = document.createElement(tag);
      el.className = className;
      el.textContent = text;
      return el;
    };
    const days = make('ul', 'week__days');
    for (const status of ['logged', 'goal']) {
      const day = make('button', `week__day week__day--${status}`);
      day.setAttribute('type', 'button');
      day.setAttribute('aria-label', status);
      day.append(make('span', 'week__number', '8'), make('span', 'week__mark'));
      const item = make('li', '');
      item.append(day);
      days.append(item);
    }
    const main = make('main', '');
    main.append(make('div', 'card', 'card'), make('div', 'banner', 'banner'), make('div', 'dialog', 'dialog'), days);
    document.body.replaceChildren(main);
  });
}

const filters = (page: Page) =>
  page.evaluate(() =>
    ['.card', '.banner', '.dialog'].map((selector) => {
      const el = document.querySelector(selector);
      return el ? getComputedStyle(el).backdropFilter : `${selector} missing`;
    }),
  );

test('891 glass sets backdrop-filter on card, banner and dialog; solid sets none', async ({ page }) => {
  await mountKit(page);
  await expect(page.locator('html')).toHaveAttribute('data-surface', 'glass');
  for (const filter of await filters(page)) expect(filter).toContain('blur(');
  await page.evaluate(() => (document.documentElement.dataset.surface = 'solid'));
  expect(await filters(page)).toEqual(['none', 'none', 'none']);
});

test('891 reduced transparency resolves to solid: no backdrop-filter', async ({ page }) => {
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setEmulatedMedia', {
    features: [{ name: 'prefers-reduced-transparency', value: 'reduce' }],
  });
  await mountKit(page);
  await expect(page.locator('html')).toHaveAttribute('data-surface', 'solid');
  expect(await filters(page)).toEqual(['none', 'none', 'none']);
});

test('893 logged and goal week marks differ by shape and the focused day shows the focus token', async ({ page }) => {
  await mountKit(page);
  const mark = (status: string) =>
    page.locator(`.week__day--${status} .week__mark`).evaluate((el) => {
      const style = getComputedStyle(el);
      const box = el.getBoundingClientRect();
      return {
        width: box.width,
        height: box.height,
        border: style.borderTopWidth,
        borderColor: style.borderTopColor,
        fill: style.backgroundColor,
      };
    });
  const logged = await mark('logged');
  const goal = await mark('goal');
  expect(logged.width).toBeGreaterThan(0);
  expect(goal.width).toBeGreaterThan(0);
  expect(logged.border).toBe('2px');
  // Hollow ring against filled dot: the same outline, only the goal mark is filled with it.
  expect(logged.fill).toBe('rgba(0, 0, 0, 0)');
  expect(goal.fill).toBe(goal.borderColor);
  expect(goal.borderColor).not.toBe('rgba(0, 0, 0, 0)');

  await page.keyboard.press('Tab');
  const ring = await page.evaluate(() => {
    const probe = document.createElement('div');
    probe.style.color = 'var(--focus)';
    document.body.append(probe);
    const token = getComputedStyle(probe).color;
    probe.remove();
    const style = getComputedStyle(document.activeElement as Element);
    return {
      day: (document.activeElement as Element).getAttribute('aria-label'),
      style: style.outlineStyle,
      width: style.outlineWidth,
      color: style.outlineColor,
      token,
    };
  });
  expect(ring).toMatchObject({ day: 'logged', style: 'solid', width: '2px', color: ring.token });
});
