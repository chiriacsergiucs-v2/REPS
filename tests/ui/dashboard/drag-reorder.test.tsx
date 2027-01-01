// Task 760 (F-098, ADR-033 decision 7): a drop changes the layout as the move button does, and with reduced motion on
// nothing is animated. jsdom has no layout, so the widget sections are given stacked rectangles for the keyboard drag.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { fakeIdentity } from '../../find-it/fakes/identity.ts';
import { fakeStrength } from '../../find-it/fakes/strength.ts';
import { renderStrength, resetStrength } from '../../find-it/strength/strength-render.tsx';
import '../../find-it/modules/strength.ts';
import '../../find-it/modules/home.ts';

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const section = this.closest('section');
    const at = section ? [...(section.parentElement?.children ?? [])].indexOf(section) : 0;
    return new DOMRect(0, Math.max(0, at) * 100, 300, 90);
  });
});

afterEach(async () => {
  vi.restoreAllMocks();
  await resetStrength();
  await closeDeviceStore();
});

const FOOD = () => t('journal.food.heading');
const named = (action: string, widget: string) => tWidgets('dashboard.action', { action, widget });
const order = () =>
  screen.getAllByRole('region').map((section) => within(section).getByRole('heading', { level: 2 }).textContent);
const tick = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function edit(reduce = false) {
  const identity = fakeIdentity();
  const view = renderStrength({ route: '/jurnal', width: 390, strength: fakeStrength(), data: { identity } });
  if (reduce) {
    const real = window.matchMedia;
    window.matchMedia = (query: string) =>
      query.includes('prefers-reduced-motion') ? ({ ...real(query), matches: true } as MediaQueryList) : real(query);
  }
  await view.user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
  await screen.findByRole('button', { name: named(tWidgets('dashboard.drag'), FOOD()) });
  return { ...view, identity };
}

/** Picks Food up with the keyboard and moves it down one place, without dropping it. */
async function lift() {
  const handle = screen.getByRole('button', { name: named(tWidgets('dashboard.drag'), FOOD()) });
  handle.focus();
  fireEvent.keyDown(handle, { key: ' ', code: 'Space' });
  await tick();
  fireEvent.keyDown(document.activeElement ?? handle, { key: 'ArrowDown', code: 'ArrowDown' });
  await tick();
}
const drop = async (code = 'Space') => {
  fireEvent.keyDown(document.activeElement ?? document.body, { key: code === 'Space' ? ' ' : code, code });
  await tick();
};
const food = () => screen.getByRole('heading', { level: 2, name: FOOD() }).closest('section') as HTMLElement;

describe('Task 760 drag to reorder (web)', () => {
  test('a drop gives the same order, announcement and saved layout as "move down"', async () => {
    const buttons = await edit();
    const before = order();
    await buttons.user.click(screen.getByRole('button', { name: named(tWidgets('dashboard.moveDown'), FOOD()) }));
    const byButton = order();
    expect(byButton).not.toEqual(before);
    await buttons.user.click(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(buttons.identity.layoutSaves).toHaveLength(1));
    const saved = buttons.identity.layouts.client_home?.layout;
    await resetStrength();
    await closeDeviceStore();
    Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });

    const dragged = await edit();
    expect(order()).toEqual(before);
    await lift();
    await drop();
    await waitFor(() => expect(order()).toEqual(byButton));
    const moved = tWidgets('dashboard.moved', { widget: FOOD(), position: '2', total: String(before.length) });
    expect((await screen.findAllByText(moved)).length).toBeGreaterThan(0);
    await dragged.user.click(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(dragged.identity.layoutSaves).toHaveLength(1));
    expect(dragged.identity.layouts.client_home?.layout).toEqual(saved);
  });

  test('a cancelled drag changes nothing', async () => {
    await edit();
    const before = order();
    await lift();
    await drop('Escape');
    expect(order()).toEqual(before);
  });

  test('the widgets glide during a drag unless reduced motion is on', async () => {
    await edit();
    await lift();
    const others = () => screen.getAllByRole('region').map((section) => section.style.transition);
    expect(others().some((value) => value.includes('transform'))).toBe(true);
    await drop('Escape');
  });

  test('with reduced motion on, no widget is given a transition', async () => {
    await edit(true);
    await lift();
    expect(food().style.transform).not.toBe('');
    expect(screen.getAllByRole('region').map((section) => section.style.transition)).toEqual(
      screen.getAllByRole('region').map(() => ''),
    );
    await drop('Escape');
  });
});
