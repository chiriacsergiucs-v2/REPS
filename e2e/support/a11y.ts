// Browser checks shared by e2e/a11y.spec.ts and e2e/layout.spec.ts (WP-072; ui-tests.md §4 A-05, A-07, A-10, A-11):
// keyboard-only movement with the focus ring checked at every stop, pointer target sizes (WCAG 2.2 SC 2.5.8), page
// overflow, navigation labels at 200 % text, and sign-in by emailed code against the local stack (M-mail). Also the
// rules-engine scan (T-191, A-01), 44 px targets under `pointer: coarse` (A-10) and reduced motion (A-12).
import { expect, type Locator, type Page } from '@playwright/test';
import axe from 'axe-core';
import { AXE_EXTRA_RULES, AXE_TAGS, describeViolations } from '../../tests/find-it/axe-rules.ts';
import { codeFor, walkthrough, walkthroughMarked } from './stack.ts';

export { MAILPIT } from './stack.ts';

/** The focused element (or the option box that draws its ring, CMP-016) shows a visible outline (A-07). */
export async function expectFocusVisible(page: Page): Promise<void> {
  const state = await page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body || el === document.documentElement) return 'none';
    for (let node: Element | null = el, depth = 0; node && depth < 3; node = node.parentElement, depth += 1) {
      const style = getComputedStyle(node);
      if (style.outlineStyle !== 'none' && Number.parseFloat(style.outlineWidth) >= 2) return 'visible';
    }
    return `no ring on ${el.tagName.toLowerCase()} type=${el.getAttribute('type') ?? ''} name=${el.getAttribute('aria-label') ?? el.getAttribute('name') ?? ''} class=${el.className} parent=${el.parentElement?.className ?? ''} "${(el.textContent ?? '').trim().slice(0, 40)}"`;
  });
  if (state !== 'none') expect(state).toBe('visible');
}

/** Presses Tab until `target` has focus, checking the focus ring at every stop (T-192: focus always visible). */
export async function tabTo(page: Page, target: Locator, max = 150): Promise<void> {
  const handle = await target.elementHandle();
  if (!handle) throw new Error('tabTo: the target is not in the page');
  for (let i = 0; i < max; i += 1) {
    if (await handle.evaluate((el) => el === document.activeElement || el.contains(document.activeElement))) {
      await expectFocusVisible(page);
      return;
    }
    await page.keyboard.press('Tab');
    await expectFocusVisible(page);
  }
  throw new Error(`tabTo: not reached with ${max} Tab presses`);
}

/** Tab to a control and press Enter. */
export async function activate(page: Page, target: Locator): Promise<void> {
  await tabTo(page, target);
  await page.keyboard.press('Enter');
}

/** Tab to a text field and type into it. */
export async function typeInto(page: Page, field: Locator, text: string): Promise<void> {
  await tabTo(page, field);
  await page.keyboard.type(text);
}

/** Tab into a radio group, then Space and the arrow keys until `option` is checked (WAI-ARIA radio group pattern). */
export async function chooseByKeyboard(page: Page, group: Locator, option: string): Promise<void> {
  await tabTo(page, group);
  const radio = group.getByRole('radio', { name: option, exact: true });
  await page.keyboard.press('Space');
  for (let i = 0; i < 10 && !(await radio.isChecked()); i += 1) await page.keyboard.press('ArrowDown');
  await expect(radio).toBeChecked();
}

/** Sign in by emailed code with the keyboard only. */
export async function signInByKeyboard(page: Page, email: string): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: 'Intră în cont sau creează unul' })).toBeVisible();
  await typeInto(page, page.getByLabel('Adresa de e-mail'), email);
  await activate(page, page.getByRole('button', { name: 'Trimite codul' }));
  await expect(page.getByText(`Am trimis un e-mail la ${email}.`, { exact: false })).toBeVisible();
  await typeInto(page, page.getByLabel('Codul primit pe e-mail'), await codeFor(email));
  await activate(page, page.getByRole('button', { name: 'Intră în cont' }));
}

/** SCR-057 with the keyboard only: a new account gives consent before the first journal use (WP-065). */
export async function giveConsentByKeyboard(page: Page): Promise<void> {
  await expect(page.getByRole('heading', { level: 1, name: 'Acord pentru datele de sănătate' })).toBeVisible();
  await activate(page, page.getByRole('button', { name: 'Sunt de acord' }));
  // The first-run walkthrough that follows (Task 480) is closed by keyboard too.
  const marked = walkthroughMarked(page);
  await activate(page, walkthrough(page).getByRole('button', { name: 'Sari peste' }));
  await marked;
  await expect(walkthrough(page)).toHaveCount(0);
}

/**
 * Interactive elements smaller than `min` × `min` CSS px, with the exceptions of WCAG 2.2 SC 2.5.8: 24 px by default
 * (T-196). A-10 asks 44 px under `pointer: coarse` for buttons, links in rows, checkboxes and segments; with
 * `rowLinksOnly` a link shown inline (inside running text) is not one of those and is left out.
 */
export async function smallTargets(page: Page, min = 24, rowLinksOnly = false): Promise<string[]> {
  return page.evaluate(
    ([MIN, ROW_LINKS_ONLY]) => {
      const found: string[] = [];
      const selector =
        'a[href], button, input, select, textarea, summary, [role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="tab"]';
      for (const el of document.querySelectorAll<HTMLElement>(selector)) {
        const style = getComputedStyle(el);
        let box = el.getBoundingClientRect();
        if (style.display === 'none' || style.visibility === 'hidden' || box.width === 0 || box.height === 0) continue;
        // Off-screen until focused (the skip link) or clipped to 1 px (a visually hidden native control).
        if (box.bottom <= 0 || box.right <= 0 || box.left >= window.innerWidth) continue;
        const hidden = style.opacity === '0' || (box.width <= 1 && box.height <= 1);
        // A native control inside its label: the label is the target the person presses.
        const label = el.closest('label');
        if (label && (el.tagName === 'INPUT' || hidden)) box = label.getBoundingClientRect();
        else if (hidden) continue;
        // Inline exception: a link inside a sentence.
        const parentText = (el.parentElement?.textContent ?? '').trim().length;
        if (el.tagName === 'A' && style.display === 'inline' && parentText > (el.textContent ?? '').trim().length)
          continue;
        if (ROW_LINKS_ONLY && el.tagName === 'A' && style.display === 'inline') continue;
        if (box.width < MIN || box.height < MIN) {
          const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40);
          found.push(`${el.tagName.toLowerCase()} "${name}" ${+box.width.toFixed(1)}×${+box.height.toFixed(1)}`);
        }
      }
      return found;
    },
    [min, rowLinksOnly] as const,
  );
}

/** A-12: every element (or pseudo-element) whose computed transition or animation lasts longer than 0 s. */
export function movingElements(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const seconds = (list: string): number =>
      Math.max(
        ...list.split(',').map((v) => (v.trim().endsWith('ms') ? Number.parseFloat(v) / 1000 : Number.parseFloat(v))),
      );
    const found: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>('*')) {
      for (const pseudo of [null, '::before', '::after']) {
        const style = getComputedStyle(el, pseudo);
        const longest = Math.max(seconds(style.transitionDuration), seconds(style.animationDuration));
        if (longest > 0) found.push(`${el.tagName.toLowerCase()}.${String(el.className)}${pseudo ?? ''} ${longest}s`);
      }
    }
    return found;
  });
}

/**
 * T-191 (A-01): the axe-core rules for WCAG 2.0, 2.1 and 2.2 at A and AA over the whole page, contrast included. The
 * engine is injected as a script tag, so the context needs `bypassCSP` (the build's CSP allows only its own scripts).
 */
export async function axeViolations(page: Page): Promise<string[]> {
  if (!(await page.evaluate(() => 'axe' in window))) await page.addScriptTag({ content: axe.source });
  const violations = await page.evaluate(
    async ({ tags, extra }) => {
      const engine = (window as unknown as { axe: typeof axe }).axe;
      const result = await engine.run(document, {
        runOnly: { type: 'tag', values: tags },
        rules: Object.fromEntries(extra.map((id) => [id, { enabled: true }])),
        resultTypes: ['violations'],
      });
      return result.violations.map((v) => ({ id: v.id, nodes: v.nodes.map((n) => ({ target: n.target })) }));
    },
    { tags: [...AXE_TAGS], extra: [...AXE_EXTRA_RULES] },
  );
  return describeViolations(violations);
}

/** Horizontal page overflow in CSS px (≤ 0 means none). */
export function overflow(page: Page): Promise<number> {
  return page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
}

/** At 200 % text size, every navigation label is fully shown: it may wrap, never be cut (UI-D29, A-11). */
export async function clippedNavLabels(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('nav a')]
      .filter((a) => a.scrollWidth > a.clientWidth + 1 || a.scrollHeight > a.clientHeight + 1)
      .map((a) => (a.textContent ?? '').trim()),
  );
}
