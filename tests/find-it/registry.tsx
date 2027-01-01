// What the test file's modules give the app (Task 1062): parts, `data/` fakes and session hooks. `setup.tsx` builds the
// app from them; `modules/*.ts` add to them.
import type { ReactElement } from 'react';
import type { AppParts, RouteProps } from '../../apps/web/src/app/parts.tsx';
import type { AppData, SessionHooks } from '../../apps/web/src/app/services.tsx';

/** A consent or coaching route's screen, or null when the id is the other's. */
export type CoachingPath = (routeId: string, params: Record<string, string>) => ReactElement | null;

export interface HarnessModule {
  parts?: AppParts;
  /** Screens of `/conexiuni`, which consent and coaching share. */
  connections?: CoachingPath;
  /** The default fakes, given what the test passed and what earlier modules added; only absent fields are taken. */
  data?: (data: Partial<AppData>) => Partial<AppData>;
  hooks?: ReadonlyArray<SessionHooks>;
}

const modules = new Set<HarnessModule>();

export function addModule(module: HarnessModule): void {
  modules.add(module);
}

/** What the app reached that no module gives: part names and `data.<domain>.<member>`. */
export const missing = new Set<string>();

export function missingPart(name: string) {
  return function Missing(): null {
    missing.add(name);
    return null;
  };
}

const PART_NAMES = [
  'SignInRoute',
  'AccountRoute',
  'ConsentRoute',
  'FoodRoute',
  'StrengthRoute',
  'TransferRoute',
  'SettingsRoute',
  'SocialRoute',
  'DiscoveryRoute',
  'CommunityRoute',
  'HealthRoute',
  'BodyRoute',
  'AdminRoute',
  'JournalRoute',
  'WeeklyRoute',
  'HistoryRoute',
  'TodayRoute',
  'ProgressRoute',
  'DeleteFoodData',
  'OnboardingSheet',
  'RecallSheet',
  'LinkAccountDialog',
] as const satisfies ReadonlyArray<keyof AppParts>;

const fallback = Object.fromEntries(PART_NAMES.map((name) => [name, missingPart(name)])) as AppParts;

const MissingConnections = missingPart('CoachingRoute');

let built: AppParts | null = null;

export function buildParts(): AppParts {
  if (built) return built;
  const paths = [...modules].flatMap((m) => (m.connections ? [m.connections] : []));
  function Connections({ routeId, params }: RouteProps): ReactElement {
    for (const path of paths) {
      const screen = path(routeId, params);
      if (screen) return screen;
    }
    return <MissingConnections />;
  }
  built = Object.assign({}, fallback, { CoachingRoute: Connections }, ...[...modules].map((m) => m.parts)) as AppParts;
  return built;
}

const DOMAIN_DATA = ['food', 'consent', 'strength', 'transfer', 'coaching', 'strengthTrainer', 'foodTrainer'] as const;

/** A domain's `data/` with no module: every method it is asked for fails the test. */
function missingData(domain: string): never {
  return new Proxy(
    {},
    {
      get: (_, member) => {
        if (typeof member !== 'string' || member === 'then') return undefined;
        missing.add(`data.${domain}.${member}`);
        return () => new Promise(() => undefined);
      },
    },
  ) as never;
}

export function buildData(given: Partial<AppData>): AppData {
  const data: Partial<AppData> = { ...given };
  for (const module of modules) {
    for (const [key, value] of Object.entries(module.data?.(data) ?? {})) {
      (data as Record<string, unknown>)[key] ??= value;
    }
  }
  const noStrength = !data.strength;
  for (const domain of DOMAIN_DATA) data[domain] ??= missingData(domain);
  // The shell asks for a workout draft on a launch at `/` and `/jurnal`: without strength there is none.
  if (noStrength) {
    data.strength = new Proxy(data.strength as object, {
      get: (target, member) =>
        member === 'loadDraft' ? async () => ({ ok: true, value: null }) : Reflect.get(target, member),
    }) as AppData['strength'];
  }
  return data as AppData;
}

export function buildHooks(): SessionHooks[] {
  return [...new Set([...modules].flatMap((m) => m.hooks ?? []))];
}
