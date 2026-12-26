// A small history router (no dependency): the path is the URL path under the base (ADR-018), links are plain anchors
// whose clicks are handled in-app, and "Înapoi" follows UI-D22 (back when the previous entry is the parent, otherwise
// replace with the parent; never push).
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { config } from '../platform/config.ts';
import { LeaveGuardContext, type LeaveGuard, type LeaveGuardRegistry } from '../ui-kit/index.ts';

const base = config.basePath.endsWith('/') ? config.basePath : `${config.basePath}/`;

/** The href of an in-app path, e.g. '/jurnal' → '/REPS/jurnal'. */
export function href(path: string): string {
  return `${base}${path.replace(/^\/+/, '')}`;
}

function currentPath(): string {
  const { pathname } = window.location;
  const inside = pathname.startsWith(base) ? pathname.slice(base.length - 1) : pathname;
  return inside === '' ? '/' : inside;
}

type HistoryState = { repsPrev?: string; repsPrevQuery?: string; repsKey?: number } | null;
/** `view` changes only what the screen shows (a tab, a range): the screen stays, so no leave guard is asked. */
type Navigate = (to: string, options?: { replace?: boolean; view?: boolean }) => void;
/**
 * `launch` is true while the first path of this app start is shown: no in-app navigation and no history step has
 * happened yet. A launch at `/jurnal` with a draft opens SCR-021, an in-app visit does not (UI-D23, RV3-008).
 */
type RouterValue = { path: string; search: string; navigate: Navigate; launch: boolean };
const RouterContext = createContext<RouterValue | null>(null);

let lastKey = Date.now();
/** Names a history entry, so its scroll position can be found again. */
const newKey = (): number => ++lastKey;

const DATE_TAIL = /\/\d{4}-\d{2}-\d{2}$/;
const pathOf = (to: string): string => to.split('?')[0] ?? '';
/** Only the date at the end of the path differs: a DateStepper step, which keeps the screen mounted. */
function isDateStep(from: string, to: string): boolean {
  const [a, b] = [pathOf(from), pathOf(to)];
  return a !== b && a.replace(DATE_TAIL, '') === b.replace(DATE_TAIL, '');
}

/** How long a returned-to screen has to load enough content for its old scroll position. */
const RESTORE_MS = 5000;
const USER_SCROLL = ['wheel', 'touchstart', 'pointerdown', 'keydown'] as const;

/**
 * Scrolls to `top` once the page is tall enough (the data has loaded), or as far as it goes after RESTORE_MS. The
 * person's own input cancels it. Returns the cancel.
 */
function restoreScroll(top: number): () => void {
  const deadline = performance.now() + RESTORE_MS;
  let frame = 0;
  const cancel = () => {
    cancelAnimationFrame(frame);
    for (const name of USER_SCROLL) window.removeEventListener(name, cancel);
  };
  // In a frame, so it runs after the shell has moved the focus to the heading.
  const step = () => {
    const room = document.documentElement.scrollHeight - window.innerHeight;
    if (room < top && performance.now() < deadline) {
      frame = requestAnimationFrame(step);
      return;
    }
    cancel();
    window.scrollTo(0, top);
  };
  for (const name of USER_SCROLL) window.addEventListener(name, cancel, { passive: true });
  frame = requestAnimationFrame(step);
  return cancel;
}

export function RouterProvider({ children }: { children: ReactNode }): ReactElement {
  const [location, setLocation] = useState(() => ({ path: currentPath(), search: window.location.search }));
  const [launch, setLaunch] = useState(true);

  // The screen's leave guards (G-051): asked before any in-app navigation or history step while one holds a draft.
  const guards = useRef(new Set<LeaveGuard>());
  const registry = useMemo<LeaveGuardRegistry>(
    () => ({
      register: (guard) => {
        guards.current.add(guard);
        return () => {
          guards.current.delete(guard);
        };
      },
    }),
    [],
  );
  const shownRef = useRef(window.location.href);
  const shownState = useRef<HistoryState>((window.history.state as HistoryState) ?? null);
  const currentPathShown = useRef(currentPath());
  const holding = useCallback(
    (to: string): LeaveGuard | undefined =>
      [...guards.current].find((g) => g.dirty() && !(g.staysOnDateStep && isDateStep(currentPathShown.current, to))),
    [],
  );
  // Scroll position of each history entry that was left, by its key.
  const positions = useRef(new Map<number, number>());
  const cancelRestore = useRef<() => void>(() => undefined);
  const rememberScroll = useCallback(() => {
    cancelRestore.current();
    const key = shownState.current?.repsKey;
    if (key !== undefined) positions.current.set(key, window.scrollY);
  }, []);

  const move = useCallback<Navigate>(
    (to, options) => {
      rememberScroll();
      const prev = currentPath();
      const query = window.location.search;
      const url = href(to);
      if (options?.replace) {
        const state = (window.history.state as HistoryState) ?? {};
        window.history.replaceState(state, '', url);
      } else {
        window.history.pushState({ repsPrev: prev, repsPrevQuery: prev + query, repsKey: newKey() }, '', url);
      }
      currentPathShown.current = currentPath();
      shownRef.current = window.location.href;
      shownState.current = (window.history.state as HistoryState) ?? null;
      setLaunch(false);
      setLocation({ path: currentPath(), search: window.location.search });
    },
    [rememberScroll],
  );

  const navigate = useCallback<Navigate>(
    (to, options) => {
      const guard = options?.view ? undefined : holding(to);
      if (guard) guard.ask(() => move(to, options));
      else move(to, options);
    },
    [move, holding],
  );

  // The router restores the scroll itself, after the data has loaded; a reload is left to the browser.
  useEffect(() => {
    const manual = () => {
      window.history.scrollRestoration = 'manual';
    };
    const auto = () => {
      window.history.scrollRestoration = 'auto';
    };
    manual();
    window.addEventListener('pagehide', auto);
    window.addEventListener('pageshow', manual);
    const state = (window.history.state as HistoryState) ?? {};
    if (state.repsKey === undefined) window.history.replaceState({ ...state, repsKey: newKey() }, '');
    shownState.current = window.history.state as HistoryState;
    return () => {
      auto();
      cancelRestore.current();
      window.removeEventListener('pagehide', auto);
      window.removeEventListener('pageshow', manual);
    };
  }, []);

  useEffect(() => {
    const onPop = () => {
      // A step onto the same URL is a dialog opening or closing (Dialog pushes its own history entry), not a leave.
      const left = window.location.href !== shownRef.current;
      const target = new URL(window.location.href);
      const to = `${target.pathname.slice(base.length - 1)}${target.search}`;
      const guard = left ? holding(to) : undefined;
      if (guard) {
        // The browser already stepped: put the screen's own entry back, ask, and step on only when told to.
        window.history.pushState(shownState.current ?? {}, '', shownRef.current);
        guard.ask(() => move(to));
        return;
      }
      if (left) {
        rememberScroll();
        const key = (window.history.state as HistoryState)?.repsKey;
        const top = key === undefined ? undefined : positions.current.get(key);
        if (top) cancelRestore.current = restoreScroll(top);
      }
      currentPathShown.current = currentPath();
      shownRef.current = window.location.href;
      shownState.current = (window.history.state as HistoryState) ?? null;
      setLaunch(false);
      setLocation({ path: currentPath(), search: window.location.search });
    };
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }
      const anchor = event.target instanceof Element ? event.target.closest('a') : null;
      const raw = anchor?.getAttribute('href');
      if (!anchor || !raw || raw.startsWith('#') || anchor.target || anchor.hasAttribute('download')) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || !url.pathname.startsWith(base)) return;
      event.preventDefault();
      navigate(`${url.pathname.slice(base.length - 1)}${url.search}`);
    };
    window.addEventListener('popstate', onPop);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('click', onClick);
    };
  }, [navigate, move, holding, rememberScroll]);

  const value = useMemo(() => ({ ...location, navigate, launch }), [location, navigate, launch]);
  return (
    <RouterContext.Provider value={value}>
      <LeaveGuardContext.Provider value={registry}>{children}</LeaveGuardContext.Provider>
    </RouterContext.Provider>
  );
}

export function useRouter(): RouterValue {
  const value = useContext(RouterContext);
  if (!value) throw new Error('useRouter needs a RouterProvider (programming fault)');
  return value;
}

/** UI-D22: go back when the previous history entry is the parent route, otherwise replace with the parent. */
export function useBack(parent: string): () => void {
  const { navigate } = useRouter();
  return useCallback(() => {
    const state = window.history.state as HistoryState;
    if (state?.repsPrev === parent || state?.repsPrevQuery === parent) window.history.back();
    else navigate(parent, { replace: true });
  }, [navigate, parent]);
}
