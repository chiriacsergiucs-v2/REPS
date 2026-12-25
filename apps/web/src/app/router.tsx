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

type HistoryState = { repsPrev?: string; repsPrevQuery?: string } | null;
/** `sameScreen`: the URL changes the view of the screen shown (a range, a week), so focus stays where it is. */
type Navigate = (to: string, options?: { replace?: boolean; sameScreen?: boolean }) => void;
/**
 * `launch` is true while the first path of this app start is shown: no in-app navigation and no history step has
 * happened yet. A launch at `/jurnal` with a draft opens SCR-021, an in-app visit does not (UI-D23, RV3-008).
 */
type RouterValue = { path: string; search: string; screen: string; navigate: Navigate; launch: boolean };
const RouterContext = createContext<RouterValue | null>(null);

export function RouterProvider({ children }: { children: ReactNode }): ReactElement {
  const [location, setLocation] = useState(() => ({
    path: currentPath(),
    search: window.location.search,
    screen: currentPath() + window.location.search,
  }));
  const [launch, setLaunch] = useState(true);

  // The screen's leave guard (G-051): asked before any in-app navigation or history step while it holds a draft.
  const guardRef = useRef<LeaveGuard | null>(null);
  const registry = useMemo<LeaveGuardRegistry>(
    () => ({
      register: (guard) => {
        guardRef.current = guard;
        return () => {
          if (guardRef.current === guard) guardRef.current = null;
        };
      },
    }),
    [],
  );
  const shownRef = useRef(window.location.href);
  const shownState = useRef<HistoryState>((window.history.state as HistoryState) ?? null);

  const move = useCallback<Navigate>((to, options) => {
    const prev = currentPath();
    const query = window.location.search;
    const url = href(to);
    if (options?.replace) {
      const state = (window.history.state as HistoryState) ?? {};
      window.history.replaceState(state, '', url);
    } else {
      window.history.pushState({ repsPrev: prev, repsPrevQuery: prev + query }, '', url);
    }
    shownRef.current = window.location.href;
    shownState.current = (window.history.state as HistoryState) ?? null;
    setLaunch(false);
    const path = currentPath();
    const search = window.location.search;
    setLocation((shown) => ({ path, search, screen: options?.sameScreen ? shown.screen : path + search }));
  }, []);

  const navigate = useCallback<Navigate>(
    (to, options) => {
      const guard = guardRef.current;
      if (guard?.dirty()) guard.ask(() => move(to, options));
      else move(to, options);
    },
    [move],
  );

  useEffect(() => {
    const onPop = () => {
      const guard = guardRef.current;
      // A step onto the same URL is a dialog opening or closing (Dialog pushes its own history entry), not a leave.
      if (guard?.dirty() && window.location.href !== shownRef.current) {
        // The browser already stepped: put the screen's own entry back, ask, and step on only when told to.
        const target = new URL(window.location.href);
        window.history.pushState(shownState.current ?? {}, '', shownRef.current);
        guard.ask(() => move(`${target.pathname.slice(base.length - 1)}${target.search}`));
        return;
      }
      shownRef.current = window.location.href;
      shownState.current = (window.history.state as HistoryState) ?? null;
      setLaunch(false);
      const path = currentPath();
      const search = window.location.search;
      setLocation({ path, search, screen: path + search });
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
  }, [navigate, move]);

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
