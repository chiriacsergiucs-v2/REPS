// Component tests of the app shell (components.md CMP-001..CMP-006), the "Înapoi" rule (UI-D22) and the update
// prompt (D-428).
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Suspense, useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { AppShell } from '../../../apps/web/src/app/AppShell.tsx';
import { BackButton } from '../../../apps/web/src/app/BackButton.tsx';
import { lazyRoute } from '../../../apps/web/src/app/lazy-route.tsx';
import { PrimaryNav } from '../../../apps/web/src/app/PrimaryNav.tsx';
import { updateStore } from '../../../apps/web/src/app/pwa/update.ts';
import { UpdatePrompt } from '../../../apps/web/src/app/pwa/UpdatePrompt.tsx';
import { RouteErrorBoundary } from '../../../apps/web/src/app/RouteErrorBoundary.tsx';
import { RouteGuard } from '../../../apps/web/src/app/RouteGuard.tsx';
import { NAV_ITEMS, parentOf, safeNext } from '../../../apps/web/src/app/routes.ts';
import { href, RouterProvider, useRouter } from '../../../apps/web/src/app/router.tsx';
import { defaultServices } from '../../../apps/web/src/app/production-services.ts';
import { ServicesProvider, type Account } from '../../../apps/web/src/app/services.tsx';
import { StatusBanner } from '../../../apps/web/src/app/StatusBanner.tsx';
import { TopBar } from '../../../apps/web/src/app/TopBar.tsx';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';

const ACCOUNT: Account = { id: '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as AccountId, email: 'ana@example.test' };

function at(path: string) {
  window.history.replaceState(null, '', href(path));
}

function Where() {
  const { path, search } = useRouter();
  return <output aria-label="where">{`${path}${search}`}</output>;
}

function withApp(ui: React.ReactNode, account: Account | null = null) {
  return render(
    <ServicesProvider value={{ ...defaultServices, account }}>
      <RouterProvider>
        {ui}
        <Where />
      </RouterProvider>
    </ServicesProvider>,
  );
}

describe('CMP-001 AppShell', () => {
  test('the skip link targets main; the navigation is absent when signed out', () => {
    at('/x');
    withApp(<AppShell>{null}</AppShell>);
    const skip = screen.getByRole('link', { name: t('shell.skip') });
    expect(skip.getAttribute('href')).toBe('#main');
    expect(screen.getByRole('main').id).toBe('main');
    expect(screen.queryByRole('navigation')).toBeNull();
  });

  test('signed in, the shell shows the navigation and the account link', () => {
    at('/x');
    withApp(<AppShell>{null}</AppShell>, ACCOUNT);
    // Four tabs; Conexiuni is opened from the account screen, not from the bar.
    const tabs = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(tabs.map((link) => link.textContent)).toEqual(
      (['nav.journal', 'nav.food', 'nav.workouts', 'nav.progress'] as const).map((key) => t(key)),
    );
    expect(screen.getByRole('link', { name: t('nav.account') })).toBeTruthy();
  });

  /** A screen whose route chunk is still loading (G-092): its h1 appears after `release` is called. */
  function lateRoute() {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const Late = lazyRoute(() => gate.then(() => () => <h1 tabIndex={-1}>Ecran încărcat</h1>));
    function Outlet() {
      const { path, navigate } = useRouter();
      return path === '/late' ? (
        <Suspense fallback={null}>
          <Late />
        </Suspense>
      ) : (
        <button type="button" onClick={() => navigate('/late')}>
          go
        </button>
      );
    }
    return { release, Outlet };
  }

  test('design-system §11: after a route change, focus moves to the h1 of a route chunk once it has loaded', async () => {
    at('/x');
    const { release, Outlet } = lateRoute();
    withApp(
      <AppShell>
        <Outlet />
      </AppShell>,
    );
    // Awaited act: React retries a suspended render inside the act scope that started it.
    await act(async () => screen.getByRole('button', { name: 'go' }).click());
    expect(document.activeElement).toBe(screen.getByRole('main'));
    await act(async () => release());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 })));
  });

  test('a hidden h1 (a screen React keeps while a route suspends) is skipped; focus waits for the visible one', async () => {
    at('/x');
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const Late = lazyRoute(() => gate.then(() => () => <h1 tabIndex={-1}>Ecran nou</h1>));
    function Outlet() {
      const { path, navigate } = useRouter();
      if (path !== '/late') {
        return (
          <button type="button" onClick={() => navigate('/late')}>
            go
          </button>
        );
      }
      return (
        <>
          <div style={{ display: 'none' }}>
            <h1 tabIndex={-1}>Ecran vechi</h1>
          </div>
          <Suspense fallback={null}>
            <Late />
          </Suspense>
        </>
      );
    }
    withApp(
      <AppShell>
        <Outlet />
      </AppShell>,
    );
    await act(async () => screen.getByRole('button', { name: 'go' }).click());
    expect(document.activeElement).toBe(screen.getByRole('main'));
    await act(async () => release());
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Ecran nou' })));
  });

  test('a late h1 does not take focus the user has moved elsewhere', async () => {
    at('/x');
    const { release, Outlet } = lateRoute();
    withApp(
      <AppShell>
        <Outlet />
      </AppShell>,
    );
    // Awaited act: React retries a suspended render inside the act scope that started it.
    await act(async () => screen.getByRole('button', { name: 'go' }).click());
    const skip = screen.getByRole('link', { name: t('shell.skip') });
    skip.focus();
    await act(async () => release());
    await screen.findByRole('heading', { level: 1 });
    expect(document.activeElement).toBe(skip);
  });
});

describe('G-092 lazyRoute', () => {
  test('suspends until its chunk loads; after preload it renders in the same pass', async () => {
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const Route = lazyRoute(() => gate.then(() => ({ label }: { label: string }) => <p>{label}</p>));
    await act(async () => {
      render(
        <Suspense fallback={<p>loading</p>}>
          <Route label="first" />
        </Suspense>,
      );
    });
    expect(screen.getByText('loading')).toBeTruthy();
    await act(async () => release());
    expect(screen.getByText('first')).toBeTruthy();
    const Preloaded = lazyRoute(async () => () => <p>ready</p>);
    await Preloaded.preload();
    render(
      <Suspense fallback={<p>waiting</p>}>
        <Preloaded />
      </Suspense>,
    );
    expect(screen.getByText('ready')).toBeTruthy();
  });

  test('N: a chunk that fails to load is tried again on the next load', async () => {
    let calls = 0;
    const Route = lazyRoute(async () => {
      calls += 1;
      if (calls === 1) throw new Error('chunk not loaded');
      return () => <p>loaded</p>;
    });
    await expect(Route.preload()).rejects.toThrow('chunk not loaded');
    await Route.preload();
    expect(calls).toBe(2);
  });
});

describe('CMP-002 TopBar', () => {
  test('the wordmark links to the journal, named "Reps — Astăzi"; "Cont" only when signed in', () => {
    at('/');
    const { rerender } = withApp(<TopBar signedIn={false} />);
    const home = screen.getByRole('link', { name: t('shell.homeLink') });
    expect(home.getAttribute('href')).toBe(href('/jurnal'));
    expect(home.textContent).toBe(t('shell.wordmark'));
    expect(screen.queryByRole('link', { name: t('nav.account') })).toBeNull();
    rerender(
      <RouterProvider>
        <TopBar signedIn />
      </RouterProvider>,
    );
    expect(screen.getByRole('link', { name: t('nav.account') }).getAttribute('href')).toBe(href('/cont'));
  });
});

describe('CMP-003 PrimaryNav', () => {
  test('four links by name; the current one by path prefix has aria-current="page"', () => {
    at('/');
    withApp(<PrimaryNav items={NAV_ITEMS} path="/antrenamente/abc" />);
    const links = within(screen.getByRole('navigation')).getAllByRole('link');
    expect(links.map((l) => l.textContent)).toEqual([
      t('nav.journal'),
      t('nav.food'),
      t('nav.workouts'),
      t('nav.progress'),
    ]);
    expect(screen.getByRole('link', { name: t('nav.workouts') }).getAttribute('aria-current')).toBe('page');
    expect(links.filter((l) => l.getAttribute('aria-current'))).toHaveLength(1);
  });
});

describe('CMP-004 StatusBanner', () => {
  test('offline and expired texts in a status region; nothing when null', () => {
    const { rerender } = render(<StatusBanner status="offline" />);
    expect(screen.getByRole('status').textContent).toBe(t('banner.offline'));
    rerender(<StatusBanner status="expired" />);
    expect(screen.getByRole('status').textContent).toBe(t('auth.expired'));
    rerender(<StatusBanner status={null} />);
    expect(screen.getByRole('status').textContent).toBe('');
  });
});

describe('CMP-005 RouteGuard', () => {
  test('signed out on a signed-in route: replaced by sign-in with next', () => {
    at('/mancare/2026-12-07?x=1');
    withApp(
      <RouteGuard auth="signedIn" features={['F-017']}>
        <p>protected</p>
      </RouteGuard>,
    );
    expect(screen.queryByText('protected')).toBeNull();
    expect(screen.getByLabelText('where').textContent).toBe(
      `/autentificare?next=${encodeURIComponent('/mancare/2026-12-07?x=1')}`,
    );
  });

  test('signed in on a signed-out route: replaced by the journal', () => {
    at('/autentificare');
    withApp(
      <RouteGuard auth="signedOut" features={['F-001']}>
        <p>sign in</p>
      </RouteGuard>,
      ACCOUNT,
    );
    expect(screen.queryByText('sign in')).toBeNull();
    expect(screen.getByLabelText('where').textContent).toBe('/jurnal');
  });

  test('a disabled feature renders SCR-003; an allowed visit renders the children', () => {
    at('/cont/export');
    const { unmount } = withApp(
      <RouteGuard auth="signedIn" features={['F-060']} enabled={['F-001']}>
        <p>export</p>
      </RouteGuard>,
      ACCOUNT,
    );
    expect(screen.getByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    unmount();
    withApp(
      <RouteGuard auth="signedIn" features={['F-060']}>
        <p>export</p>
      </RouteGuard>,
      ACCOUNT,
    );
    expect(screen.getByText('export')).toBeTruthy();
  });

  test('next accepts only a same-origin path', () => {
    expect(safeNext('/invitatie')).toBe('/invitatie');
    expect(safeNext('//evil.example')).toBeNull();
    expect(safeNext('https://evil.example')).toBeNull();
    expect(safeNext('/\\evil')).toBeNull();
    expect(safeNext(null)).toBeNull();
  });
});

describe('CMP-006 RouteErrorBoundary', () => {
  test('a render fault shows the generic error; "Încearcă din nou" resets the boundary', async () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let broken = true;
    function Fragile() {
      if (broken) throw new Error('render fault');
      return <p>recovered</p>;
    }
    render(
      <RouteErrorBoundary resetKey="/a">
        <Fragile />
      </RouteErrorBoundary>,
    );
    expect(screen.getByRole('alert').textContent).toContain(t('error.generic'));
    broken = false;
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(screen.getByText('recovered')).toBeTruthy();
    quiet.mockRestore();
  });
});

describe('UI-D22 "Înapoi"', () => {
  function Child() {
    const { navigate } = useRouter();
    const [ready, setReady] = useState(false);
    return ready ? (
      <BackButton />
    ) : (
      <button
        type="button"
        onClick={() => {
          navigate('/mancare/intrare/1');
          setReady(true);
        }}
      >
        open
      </button>
    );
  }

  test('goes back when the previous entry is the parent route', async () => {
    at('/mancare/intrare');
    withApp(<Child />);
    const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
    await userEvent.click(screen.getByRole('button', { name: 'open' }));
    await userEvent.click(screen.getByRole('button', { name: t('action.back') }));
    expect(back).toHaveBeenCalledTimes(1);
    back.mockRestore();
  });

  test('otherwise replaces the entry with the parent and never pushes', async () => {
    at('/mancare/intrare/1');
    withApp(<BackButton />);
    const push = vi.spyOn(window.history, 'pushState');
    const length = window.history.length;
    await userEvent.click(screen.getByRole('button', { name: t('action.back') }));
    expect(screen.getByLabelText('where').textContent).toBe('/mancare/intrare');
    expect(push).not.toHaveBeenCalled();
    expect(window.history.length).toBe(length);
    push.mockRestore();
    expect(parentOf('/conexiuni/client/r1/sesiune/s1')).toBe('/conexiuni/client/r1/sesiune');
    expect(parentOf('/jurnal')).toBe('/');
  });
});

describe('D-428 update prompt', () => {
  test('hidden until a new version waits; "Reîncarcă" asks the waiting worker to take over', async () => {
    render(<UpdatePrompt />);
    expect(screen.queryByText(t('update.ready'))).toBeNull();
    const postMessage = vi.fn();
    const listeners: Array<() => void> = [];
    const worker = {
      state: 'installing',
      postMessage,
      addEventListener: (_type: string, fn: () => void) => listeners.push(fn),
    };
    const container = {
      controller: {},
      addEventListener: () => undefined,
      register: () =>
        Promise.resolve({
          waiting: null,
          installing: worker,
          addEventListener: () => undefined,
          update: () => Promise.resolve(),
        }),
    } as unknown as ServiceWorkerContainer;
    vi.resetModules();
    vi.doMock('../../../apps/web/src/platform/config.ts', () => ({
      config: { basePath: '/', buildSha: 'b', production: true },
    }));
    const fresh = await import('../../../apps/web/src/app/pwa/update.ts');
    const { UpdatePrompt: FreshPrompt } = await import('../../../apps/web/src/app/pwa/UpdatePrompt.tsx');
    render(<FreshPrompt />);
    await act(async () => {
      fresh.registerServiceWorker(container);
      await Promise.resolve();
    });
    worker.state = 'installed';
    act(() => listeners.forEach((fn) => fn()));
    expect(screen.getByText(t('update.ready'))).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: t('update.reload') }));
    expect(postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });
    vi.doUnmock('../../../apps/web/src/platform/config.ts');
    expect(updateStore.hasUpdate()).toBe(false);
  });
});
