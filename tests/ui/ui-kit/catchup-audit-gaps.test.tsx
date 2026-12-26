// Audit catch-up: a press outside closes the row menu, and a failed route chunk is loaded once until Retry.
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Suspense } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { lazyRoute } from '../../../apps/web/src/app/lazy-route.tsx';
import { RouteErrorBoundary } from '../../../apps/web/src/app/RouteErrorBoundary.tsx';
import { MenuButton } from '../../../apps/web/src/ui-kit/index.ts';

afterEach(() => vi.restoreAllMocks());

describe('MenuButton outside press', () => {
  test('a press inside keeps the menu open, a press outside closes it without selecting', async () => {
    const onSelect = vi.fn();
    render(
      <>
        <p>afară</p>
        <MenuButton label="Meniu" items={[{ label: 'Șterge', onSelect }]} />
      </>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Meniu' }));
    fireEvent.pointerDown(screen.getByRole('menuitem', { name: 'Șterge' }));
    expect(screen.getByRole('menu')).toBeTruthy();
    fireEvent.pointerDown(screen.getByText('afară'));
    expect(screen.queryByRole('menu')).toBeNull();
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('a route chunk that fails to load', () => {
  test('is asked for once until the boundary Retry, then once more', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const Screen = () => <h1>gata</h1>;
    const load = vi
      .fn<() => Promise<typeof Screen>>()
      .mockRejectedValueOnce(new Error('chunk'))
      .mockResolvedValue(Screen);
    const Route = lazyRoute<object>(load);
    await act(async () => {
      render(
        <RouteErrorBoundary resetKey="a">
          <Suspense fallback={<p>se încarcă</p>}>
            <Route />
          </Suspense>
        </RouteErrorBoundary>,
      );
    });
    const retry = await screen.findByRole('button', { name: t('action.retry') });
    expect(load).toHaveBeenCalledTimes(1);
    await act(() => userEvent.click(retry));
    expect(await screen.findByRole('heading', { name: 'gata' })).toBeTruthy();
    expect(load).toHaveBeenCalledTimes(2);
  });
});
