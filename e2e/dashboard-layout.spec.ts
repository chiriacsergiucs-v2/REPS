// Tasks 757 and 758 (D-729 gap rows): the real built stylesheet of the dashboard in a real browser. CMP-213 DashboardGrid
// is 2 columns in list order (S one column, M both, L both and two rows, nothing reordered to fill a gap) inside the
// screen's one 720 px content column at 1280 px (Question 768). Since #609 (docs/design-system/watercolor-rules.md) an S
// with no S neighbour takes the whole row, and the CMP-214 edit toolbar shows icon-only buttons, at least 44 × 44 px,
// that do not cover the widget content.
// The page is the sign-in screen of the production build, which loads the same stylesheets as every screen; the widget
// markup is the one DashboardGrid, WidgetFrame and EditMode render (same class names and kit buttons), so the spec
// needs neither the local stack nor an account. The signed-in screens at these widths are in e2e/layout.spec.ts.
import { expect, test, type Page } from '@playwright/test';

type Box = { left: number; top: number; width: number; height: number };

const SIZES = ['S', 'S', 'M', 'S', 'M', 'L', 'S', 'S'] as const;
const TOOLBAR = [
  ['secondary', 'Mută Widget în sus'],
  ['secondary', 'Mută Widget în jos'],
  ['secondary', 'Mărime'],
  ['secondary', 'Configurează'],
  ['text', 'Elimină'],
] as const;

function at<T>(list: readonly T[], index: number): T {
  const found = list[index];
  if (found === undefined) throw new Error(`no item ${index}`);
  return found;
}

/** Replaces the page body with the dashboard markup: one `section.widget` per size, in list order (DOM calls, no HTML). */
async function mountGrid(page: Page, sizes: readonly string[], toolbar: boolean): Promise<void> {
  await page.goto('');
  await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
  await page.evaluate(
    ([list, withToolbar, buttons]) => {
      const make = (tag: string, className?: string, text?: string): HTMLElement => {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text) el.textContent = text;
        return el;
      };
      const button = (variant: string, label: string): HTMLElement => {
        const wrap = make('span', 'btn-wrap');
        const btn = make('button', `btn btn--${variant}`);
        btn.setAttribute('type', 'button');
        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        icon.setAttribute('width', '20');
        icon.setAttribute('height', '20');
        const text = make('span', 'btn__label');
        text.append(make('span', 'visually-hidden', label));
        btn.append(icon, text);
        wrap.append(btn);
        return wrap;
      };
      const grid = make('div', 'dashboard-grid');
      grid.id = 'grid';
      list.forEach((size, i) => {
        const section = make('section', `widget widget--${size}`);
        const title = make('h2', undefined, `Widget ${i}`);
        title.id = `w${i}`;
        section.setAttribute('aria-labelledby', title.id);
        section.append(title);
        if (withToolbar) {
          const bar = make('div', 'widget__toolbar');
          bar.setAttribute('role', 'group');
          bar.setAttribute('aria-label', `Widget ${i}`);
          for (const [variant, label] of buttons) bar.append(button(variant, label));
          section.append(bar);
        }
        // Not a paragraph: on a phone a small widget with a sentence takes the whole row (checked below).
        const content = make('div', undefined, 'Conținut');
        content.style.height = '80px';
        section.append(content);
        grid.append(section);
      });
      const main = make('main', 'main');
      main.append(grid);
      document.body.replaceChildren(main);
    },
    [sizes, toolbar, TOOLBAR] as const,
  );
}

async function boxes(page: Page): Promise<Box[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('#grid > .widget')).map((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, top: r.top, width: r.width, height: r.height };
    }),
  );
}

async function gridBox(page: Page): Promise<Box> {
  const box = await page.locator('#grid').boundingBox();
  if (!box) throw new Error('the grid is not drawn');
  return { left: box.x, top: box.y, width: box.width, height: box.height };
}

const noSidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('757 at 390 px a small widget with a sentence takes the whole row', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mountGrid(page, ['S', 'S'], false);
  await page.evaluate(() => document.querySelector('#grid > .widget')?.append(document.createElement('p')));
  const [first] = await boxes(page);
  expect(first?.width).toBeCloseTo((await gridBox(page)).width, 0);
});

test('757 at 390 px two consecutive S widgets share a row; an S before an M takes the whole row', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mountGrid(page, SIZES, false);
  const b = await boxes(page);
  const grid = await gridBox(page);
  const [w0, w1, w2, w3, w4, w5, w6, w7] = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => at(b, i)) as [
    Box,
    Box,
    Box,
    Box,
    Box,
    Box,
    Box,
    Box,
  ];

  // Widgets 0 and 1 (S, S): one row, side by side, the same width.
  expect(w1.top).toBeCloseTo(w0.top, 0);
  expect(w1.left).toBeGreaterThan(w0.left + w0.width - 1);
  expect(w0.width).toBeCloseTo(w1.width, 0);
  expect(w0.width).toBeLessThan(grid.width * 0.6);
  // Widget 2 (M): below them, both columns.
  expect(w2.top).toBeGreaterThan(w0.top + w0.height - 1);
  expect(w2.width).toBeCloseTo(grid.width, 0);
  // Widget 3 (S) then widget 4 (M): the S has no S neighbour, so it takes the whole row and leaves no half empty.
  expect(w3.width).toBeCloseTo(grid.width, 0);
  expect(w3.left).toBeCloseTo(grid.left, 0);
  expect(w4.top).toBeGreaterThan(w3.top + w3.height - 1);
  expect(w4.width).toBeCloseTo(grid.width, 0);
  // Nothing is reordered to fill the gap: the document order is the visual order.
  for (let i = 1; i < b.length; i += 1) {
    expect(at(b, i).top).toBeGreaterThanOrEqual(at(b, i - 1).top - 0.5);
  }
  // Widget 5 (L): both columns, two grid rows.
  expect(w5.width).toBeCloseTo(grid.width, 0);
  expect(await page.locator('#grid > .widget--L').evaluate((el) => getComputedStyle(el).gridRowStart)).toBe('span 2');
  expect(
    await page
      .locator('#grid > .widget--M')
      .first()
      .evaluate((el) => getComputedStyle(el).gridColumnStart),
  ).toBe('span 2');
  // Widgets 6 and 7 (S, S) after the L share a row again.
  expect(w7.top).toBeCloseTo(w6.top, 0);
  expect(await noSidewaysScroll(page)).toBe(true);
});

test('757 at 1280 px the grid is two widget columns in the one 720 px content column', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await mountGrid(page, SIZES, false);
  const grid = await gridBox(page);
  // The 720 px content column less its two 20 px gutters, centred.
  expect(grid.width).toBe(680);
  expect(grid.left).toBeCloseTo((1280 - 680) / 2, 0);
  const columns = await page
    .locator('#grid')
    .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
  expect(columns).toBe(2);
  const b = await boxes(page);
  expect(at(b, 1).top).toBeCloseTo(at(b, 0).top, 0);
  expect(at(b, 0).width).toBeLessThan(grid.width / 2);
});

test('758 at 390 px the icon edit toolbar does not cover the widget content', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage();
  await mountGrid(page, ['M', 'S'], true);
  const wrapped = await page.evaluate(() => {
    const toolbar = document.querySelector('.widget__toolbar');
    if (!toolbar) return { flexWrap: 'none', rows: 0 };
    const tops = new Set(
      Array.from(toolbar.querySelectorAll('.btn')).map((el) => Math.round(el.getBoundingClientRect().top)),
    );
    return { flexWrap: getComputedStyle(toolbar).flexWrap, rows: tops.size };
  });
  expect(wrapped.flexWrap).toBe('wrap');
  // Five icon buttons of 44 px fit one row of a phone; the toolbar may still wrap for larger text.
  expect(wrapped.rows).toBe(1);

  // No toolbar button sticks out sideways or below its toolbar, and the widget content starts below the toolbar.
  const problems = await page.evaluate(() => {
    const out: string[] = [];
    for (const toolbar of Array.from(document.querySelectorAll('.widget__toolbar'))) {
      const section = toolbar.closest('section')?.getBoundingClientRect();
      const content = toolbar.nextElementSibling?.getBoundingClientRect();
      const bar = toolbar.getBoundingClientRect();
      if (!section || !content) {
        out.push('the widget has no content after its toolbar');
        continue;
      }
      if (content.top < bar.bottom - 0.5) out.push(`content starts at ${content.top}, toolbar ends at ${bar.bottom}`);
      for (const btn of Array.from(toolbar.querySelectorAll('.btn'))) {
        const r = btn.getBoundingClientRect();
        if (r.right > section.right + 0.5 || r.left < section.left - 0.5)
          out.push(`${btn.textContent} outside its widget`);
        if (r.bottom > bar.bottom + 0.5) out.push(`${btn.textContent} below its toolbar`);
      }
    }
    return out;
  });
  expect(problems).toEqual([]);
  const short = await page
    .locator('.widget__toolbar .btn')
    .evaluateAll(
      (all) => all.map((el) => el.getBoundingClientRect()).filter((r) => r.width < 44 || r.height < 44).length,
    );
  expect(short, 'toolbar buttons under 44 px').toBe(0);
  expect(await noSidewaysScroll(page)).toBe(true);
  await context.close();
});
