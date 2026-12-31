// UI audit B2: going back to a screen restores the scroll position it was left at; a new visit does not.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { href, RouterProvider, useRouter } from '../../../apps/web/src/app/router.tsx';

function Probe() {
  const { path, navigate } = useRouter();
  return (
    <button type="button" onClick={() => navigate(path === '/mancare' ? '/cont' : '/mancare')}>
      {path}
    </button>
  );
}

const scrollTo = vi.fn();

beforeEach(() => {
  scrollTo.mockReset();
  vi.stubGlobal('scrollTo', scrollTo);
  // jsdom lays nothing out: the page is made tall enough for the old position.
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => 5000 });
  window.history.replaceState(null, '', href('/mancare'));
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(document.documentElement, 'scrollHeight');
  Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
});

describe('scroll position across Back', () => {
  test('Back scrolls to where the screen was left, a forward visit does not', async () => {
    render(
      <RouterProvider>
        <Probe />
      </RouterProvider>,
    );
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 600 });
    await userEvent.click(screen.getByRole('button', { name: '/mancare' }));
    await screen.findByRole('button', { name: '/cont' });
    expect(scrollTo).not.toHaveBeenCalledWith(0, 600);
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    window.history.back();
    await screen.findByRole('button', { name: '/mancare' });
    await waitFor(() => expect(scrollTo).toHaveBeenCalledWith(0, 600));
  });
});

describe('scroll restore on a page that is still growing', () => {
  test('waits for the page to change size, then scrolls once and stops observing', async () => {
    let height = 100;
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, get: () => height });
    let resized: () => void = () => undefined;
    const disconnect = vi.fn();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe = () => undefined;
        disconnect = disconnect;
      },
    );
    render(
      <RouterProvider>
        <Probe />
      </RouterProvider>,
    );
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 600 });
    await userEvent.click(screen.getByRole('button', { name: '/mancare' }));
    await screen.findByRole('button', { name: '/cont' });
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    window.history.back();
    await screen.findByRole('button', { name: '/mancare' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(scrollTo).not.toHaveBeenCalledWith(0, 600);
    height = 5000;
    resized();
    expect(scrollTo).toHaveBeenCalledWith(0, 600);
    expect(disconnect).toHaveBeenCalled();
  });
});
