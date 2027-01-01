// Route constants and the navigation items (navigation.md §1-§3; UI-D02: links between domains are built from these
// constants, never by importing another domain's screen). A path whose feature is disabled is written only inside its
// feature constant's branch, so it is absent from a build that disables the feature (T-201).
import type { MessageKey } from '@reps/i18n';
import type { IconName } from '../ui-kit/index.ts';
import type { RouteDef } from './route-def.ts';
import { COACHING_ROUTES } from './routes-coaching.ts';
import { COMMUNITY_ROUTES } from './routes-community.ts';
import { DISCOVERY_ROUTES } from './routes-discovery.ts';
import { FOOD_ROUTES, TRENDS_PATH } from './routes-food.ts';
import { HEALTH_ROUTES } from './routes-health.ts';
import { SETTINGS_ROUTES } from './routes-settings.ts';
import { SOCIAL_ROUTES } from './routes-social.ts';
import { BODY_ROUTES } from './routes-body.ts';
import { STRENGTH_ROUTES } from './routes-strength.ts';
import { TRANSFER_ROUTES } from './routes-transfer.ts';

export const PATHS = {
  root: '/',
  journal: '/jurnal',
  signIn: '/autentificare',
  account: '/cont',
  invitation: '/invitatie',
  consent: '/cont/acord',
  /** SCR-058 privacy notice (LEG-04, WP-083); open signed in and signed out. */
  privacy: '/confidentialitate',
  /** SCR-059 About (ADR-027, WP-083). */
  about: '/despre',
  /** SCR-061 admin dashboard (Task 694, ADR-031); the database decides who may open it. */
  admin: '/admin',
  /** SCR-063 weekly summary (Task 221); behind food and strength, which it composes. */
  weekly: '/saptamana',
  /** SCR-117 Progress Hub (ADR-053). */
  progress: '/progres',
  /** SCR-065 history (Task 218); behind food and strength, which it composes. */
  history: '/istoric',
  /** SCR-146 Today checklist (Task 448); behind meal plans, which create the planned meals. */
  today: '/jurnal/lista',
} as const;

export type NavItem = { to: string; labelKey: MessageKey; icon: IconName };

/** Primary navigation (navigation.md §1): four destinations, each mounted only when its feature is enabled. */
export const NAV_ITEMS: ReadonlyArray<NavItem> = [
  ...(__FEATURE_F_017__ || __FEATURE_F_018__
    ? [{ to: PATHS.journal, labelKey: 'nav.journal', icon: 'notebook' } as const]
    : []),
  ...(__FEATURE_F_017__ ? [{ to: '/mancare', labelKey: 'nav.food', icon: 'bowl' } as const] : []),
  ...(__FEATURE_F_018__ ? [{ to: '/antrenamente', labelKey: 'nav.workouts', icon: 'dumbbell' } as const] : []),
  ...(__FEATURE_F_018__ ? [{ to: PATHS.progress, labelKey: 'nav.progress', icon: 'chart' } as const] : []),
  ...(__FEATURE_F_020__ ? [{ to: '/conexiuni', labelKey: 'nav.connections', icon: 'people' } as const] : []),
];

/** Screens reached from a tab whose path does not sit under it: the tab they keep current. */
const TAB_OF: Readonly<Record<string, string>> = {
  [PATHS.weekly]: PATHS.journal,
  [PATHS.history]: PATHS.journal,
  ...(__FEATURE_F_020__ ? { [PATHS.invitation]: '/conexiuni' } : {}),
  ...(__FEATURE_F_017__ ? { '/partajare': '/mancare' } : {}),
};

/** `aria-current` matching by path prefix (`/mancare/2026-12-07` keeps "Mâncare" current), child routes by `TAB_OF`. */
export function isCurrent(itemPath: string, path: string): boolean {
  const at = TAB_OF[path] ?? path;
  return at === itemPath || at.startsWith(`${itemPath}/`);
}

/** The in-app parent of a route: its path prefix (navigation.md §6, UI-D22). */
export function parentOf(path: string): string {
  const cut = path.replace(/\/+$/, '').lastIndexOf('/');
  return cut <= 0 ? PATHS.root : path.slice(0, cut);
}

/**
 * Mounted routes. Screens arrive with their work packages; each entry is added inside its feature constant's branch.
 * Every other path renders SCR-003 (RT-04).
 */
export const ROUTES: ReadonlyArray<RouteDef> = [
  ...(__FEATURE_F_001__
    ? ([
        { id: 'RT-01', pattern: PATHS.root, auth: 'any' },
        { id: 'RT-02', pattern: PATHS.signIn, auth: 'signedOut' },
        { id: 'RT-03', pattern: PATHS.account, auth: 'signedIn' },
        // SCR-057 Health consent (WP-065, D-494).
        { id: 'RT-33', pattern: PATHS.consent, auth: 'signedIn' },
        { id: 'RT-34', pattern: PATHS.privacy, auth: 'any' },
        { id: 'RT-35', pattern: PATHS.about, auth: 'any' },
        // SCR-061 Admin (Task 694).
        { id: 'RT-37', pattern: PATHS.admin, auth: 'signedIn' },
      ] as const)
    : []),
  ...(__FEATURE_F_017__ || __FEATURE_F_018__
    ? ([{ id: 'RT-05', pattern: PATHS.journal, auth: 'signedIn' }] as const)
    : []),
  // SCR-063 Weekly summary (Task 221, PF-052): composes the food and strength week views, so both features are needed.
  ...(__FEATURE_F_017__ && __FEATURE_F_018__
    ? ([{ id: 'RT-39', pattern: PATHS.weekly, auth: 'signedIn' }] as const)
    : []),
  // SCR-065 History (Task 218, PF-051): composes the food and strength series, so both features are needed.
  ...(__FEATURE_F_017__ && __FEATURE_F_018__
    ? ([{ id: 'RT-41', pattern: PATHS.history, auth: 'signedIn' }] as const)
    : []),
  ...(__FEATURE_F_109__ ? ([{ id: 'RT-110', pattern: PATHS.today, auth: 'signedIn' }] as const) : []),
  ...(__FEATURE_F_018__ ? ([{ id: 'RT-84', pattern: PATHS.progress, auth: 'signedIn' }] as const) : []),
  ...FOOD_ROUTES,
  ...STRENGTH_ROUTES,
  ...COACHING_ROUTES,
  ...TRANSFER_ROUTES,
  ...SETTINGS_ROUTES,
  ...SOCIAL_ROUTES,
  ...DISCOVERY_ROUTES,
  ...COMMUNITY_ROUTES,
  ...HEALTH_ROUTES,
  ...BODY_ROUTES,
];

export type { RouteDef };

/** A path segment decoded, or null for a malformed escape such as `%` (the route does not match: Not found, Task 775). */
function decodeSegment(part: string): string | null {
  try {
    return decodeURIComponent(part);
  } catch {
    return null;
  }
}

export function matchRoute(path: string, routes: ReadonlyArray<RouteDef> = ROUTES) {
  const parts = path.split('/').filter(Boolean);
  for (const route of routes) {
    const pattern = route.pattern.split('/').filter(Boolean);
    if (pattern.length !== parts.length) continue;
    const params: Record<string, string> = {};
    const hit = pattern.every((seg, i) => {
      const part = parts[i] ?? '';
      if (seg.startsWith(':')) {
        const value = decodeSegment(part);
        if (value === null) return false;
        params[seg.slice(1)] = value;
        return true;
      }
      return seg === part;
    });
    if (hit) return { route, params };
  }
  return null;
}

/** The routes whose path differs only by the date a DateStepper moves: the food day and the workout calendar month. */
const DATE_ROUTES: ReadonlySet<string> = new Set(['RT-07', 'RT-16']);

/**
 * What identifies the mounted screen: the path, except on a date route, where stepping keeps the screen and the focus
 * on the control that was used (WCAG 3.2.2). Such a screen resets its own per-date state.
 */
export function screenKey(path: string): string {
  const id = matchRoute(path)?.route.id;
  return id && DATE_ROUTES.has(id) ? id : path;
}

/** Routes whose query only picks what the screen shows (a history range, a summary week). */
const VIEW_QUERY_PATHS: readonly string[] = [PATHS.history, PATHS.weekly, TRENDS_PATH];
/** A query parameter that only picks a tab of a screen (the add-food screen's). */
export const TAB_PARAM = 'fila';

/** The part of the query that names another screen: none where it only picks a view, so focus stays on the control. */
export function screenQuery(path: string, search: string): string {
  if (VIEW_QUERY_PATHS.includes(path)) return '';
  const query = new URLSearchParams(search);
  if (!query.has(TAB_PARAM)) return search;
  query.delete(TAB_PARAM);
  const rest = query.toString();
  return rest ? `?${rest}` : '';
}

/**
 * Same-origin `next` guard (navigation.md §8, UIAC-SCR001-03): a path that starts with one '/' and is not a
 * protocol-relative URL; no fragment (an invitation token never travels in `next`, UI-D25); the sign-in route itself is
 * refused so sign-in never returns to sign-in.
 */
export function safeNext(raw: string | null): string | null {
  if (!raw || !/^\/(?!\/)[^\\#]*$/.test(raw)) return null;
  const path = raw.split('?')[0] ?? '';
  return path === PATHS.signIn ? null : raw;
}
