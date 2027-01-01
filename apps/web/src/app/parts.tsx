// What the shell renders but does not import: the screens and cross-domain sections of each domain. Production supplies
// them (production.tsx, used by main.tsx); a find-it test supplies those of the domains it covers (Task 1062), so a
// change in one domain does not select the tests of another. A part of a disabled feature is absent (T-201).
import { createContext, useContext, type ComponentType, type ReactElement, type ReactNode } from 'react';
import type { SignInLinkData } from '@reps/domain-identity';
import type { AccountId } from '@reps/shared/ids';

export type RouteProps = { routeId: string; params: Record<string, string> };
/** A screen that may load on demand: `preload` loads its chunk ahead of the first render (lazy-route.tsx). */
export type Screen<P = object> = ComponentType<P> & { preload?: () => Promise<unknown> };

export type LinkAccountDialogProps = {
  /** The link's account. */
  email: string;
  /** The account in use on this device; null when there is none. */
  current: string | null;
  link: SignInLinkData;
};

export interface AppParts {
  // Identity's screens in the shell (RT-02, RT-03, RT-33).
  SignInRoute?: Screen | undefined;
  AccountRoute?: Screen | undefined;
  ConsentRoute?: Screen | undefined;
  // The screens of the routes each domain owns.
  FoodRoute?: Screen<RouteProps> | undefined;
  StrengthRoute?: Screen<RouteProps> | undefined;
  CoachingRoute?: Screen<RouteProps> | undefined;
  TransferRoute?: Screen<RouteProps> | undefined;
  SettingsRoute?: Screen<RouteProps> | undefined;
  SocialRoute?: Screen<RouteProps> | undefined;
  DiscoveryRoute?: Screen<RouteProps> | undefined;
  CommunityRoute?: Screen<RouteProps> | undefined;
  HealthRoute?: Screen<RouteProps> | undefined;
  BodyRoute?: Screen<RouteProps> | undefined;
  AdminRoute?: Screen | undefined;
  // The screens that compose more than one domain.
  JournalRoute?: Screen<{ banner: ReactNode }> | undefined;
  WeeklyRoute?: Screen | undefined;
  HistoryRoute?: Screen | undefined;
  TodayRoute?: Screen | undefined;
  ProgressRoute?: Screen | undefined;
  /** SCR-010's banner slot, in order. */
  journalBanners?: ReadonlyArray<ComponentType> | undefined;
  // Sections and sheets of one domain that another part of the app opens.
  DeleteFoodData?: ComponentType<{ accountId: AccountId }> | undefined;
  OnboardingSheet?: ComponentType<{ onDone(): void }> | undefined;
  RecallSheet?: ComponentType<{ onDone(): void }> | undefined;
  LinkAccountDialog?: ComponentType<LinkAccountDialogProps> | undefined;
}

const PartsContext = createContext<AppParts>({});

export function PartsProvider({ value, children }: { value: AppParts; children: ReactNode }): ReactElement {
  return <PartsContext.Provider value={value}>{children}</PartsContext.Provider>;
}

export function useParts(): AppParts {
  return useContext(PartsContext);
}
