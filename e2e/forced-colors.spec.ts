// Audit batch B048, P5-80 (D-729 gap row): the built stylesheet in a real browser. A light checkbox takes the focus token
// as its accent (dark takes the brand), and in forced colours a pressed toggle is outlined inside its box, while the
// focus ring of a focused one stays. As in ui-kit-surfaces.spec.ts, the markup is mounted on the sign-in screen.
import { expect, test, type Page } from '@playwright/test';

async function mount(page: Page): Promise<void> {
  await page.goto('');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.evaluate(() => {
    const main = document.createElement('main');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = true;
    box.setAttribute('aria-label', 'box');
    main.append(box);
    for (const [name, pressed] of [
      ['on', 'true'],
      ['off', 'false'],
    ] as const) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.setAttribute('aria-pressed', pressed);
      main.append(button);
    }
    document.body.replaceChildren(main);
  });
}

/** The accent of the checkbox and the colour a token resolves to. */
const accent = (page: Page, token: string) =>
  page.evaluate((name) => {
    const probe = document.createElement('div');
    probe.style.color = `var(${name})`;
    document.body.append(probe);
    const expected = getComputedStyle(probe).color;
    probe.remove();
    return { actual: getComputedStyle(document.querySelector('input') as Element).accentColor, expected };
  }, token);

test('P5-80 the checkbox accent is the focus token in light and the brand token in dark', async ({ page }) => {
  await mount(page);
  for (const [mode, token] of [
    ['light', '--focus'],
    ['dark', '--brand'],
  ] as const) {
    await page.evaluate((value) => (document.documentElement.dataset.mode = value), mode);
    const found = await accent(page, token);
    expect(found.actual, mode).toBe(found.expected);
  }
});

const outline = (page: Page, name: string) =>
  page.getByRole('button', { name, exact: true }).evaluate((el) => {
    const style = getComputedStyle(el);
    return { style: style.outlineStyle, width: style.outlineWidth, offset: style.outlineOffset };
  });

test('P5-80 forced colours outline a pressed toggle, not an unpressed one, and keep the focus ring', async ({
  page,
}) => {
  await mount(page);
  expect((await outline(page, 'on')).style).toBe('none');
  await page.emulateMedia({ forcedColors: 'active' });
  expect(await outline(page, 'on')).toEqual({ style: 'solid', width: '2px', offset: '-4px' });
  expect((await outline(page, 'off')).style).toBe('none');
  // Tab past the checkbox to the pressed button: the focus ring replaces the inside outline.
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'on', exact: true })).toBeFocused();
  const focused = await outline(page, 'on');
  expect(focused.style).toBe('solid');
  expect(focused.offset).not.toBe('-4px');
});
