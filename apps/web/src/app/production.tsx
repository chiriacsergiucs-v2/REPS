// The production parts of App (parts.tsx): every domain's screens. The start chunk holds the shell, sign-in, the
// account screen and the journal; each domain's screens load on demand in their own route chunk (G-092). A chunk that
// fails to load throws to RouteErrorBoundary, which offers a retry. An optional part of a screen (`lazySection`) catches
// its own and leaves the screen in place. A part of a disabled feature is absent, with its code (T-201).
import { lazy } from 'react';
import { lazySection } from '../ui-kit/index.ts';
import { JournalBanner } from './journal-banner.tsx';
import { lazyRoute } from './lazy-route.tsx';
import type { AppParts } from './parts.tsx';
import { JournalToday } from './routes/JournalToday.tsx';
import { AccountRoute, ConsentRoute, SignInRoute } from './screens-account.tsx';

/** SCR-002 after a withdrawal (ADR-049), loaded on demand so the start chunk carries no food commands. */
const DeleteFoodData =
  __FEATURE_F_109__ || __FEATURE_F_118__ || __FEATURE_F_141__
    ? lazySection(() => import('./DeleteFoodData.tsx').then((m) => m.DeleteFoodData))
    : undefined;
/** The client's due questionnaire on SCR-010 (F-073, Task 461), loaded on demand. */
const QuestionnairePrompt =
  __FEATURE_F_073__ && __FEATURE_F_020__
    ? lazySection(() => import('./QuestionnairePrompt.tsx').then((m) => m.QuestionnairePrompt))
    : null;
const OnboardingSheet = lazy(() => import('./OnboardingSheet.tsx').then((m) => ({ default: m.OnboardingSheet })));
const RecallSheet = lazy(() => import('./RecallSheet.tsx').then((m) => ({ default: m.RecallSheet })));
const LinkAccountDialog = lazy(() => import('./LinkAccountDialog.tsx').then((m) => ({ default: m.LinkAccountDialog })));

export const productionParts: AppParts = {
  SignInRoute,
  AccountRoute,
  ConsentRoute,
  FoodRoute: lazyRoute(() => import('./screens-food.tsx').then((m) => m.FoodRoute)),
  StrengthRoute: lazyRoute(() => import('./screens-strength.tsx').then((m) => m.StrengthRoute)),
  CoachingRoute: lazyRoute(() => import('./screens-coaching.tsx').then((m) => m.CoachingRoute)),
  TransferRoute: lazyRoute(() => import('./screens-transfer.tsx').then((m) => m.TransferRoute)),
  SettingsRoute: lazyRoute(() => import('./screens-settings.tsx').then((m) => m.SettingsRoute)),
  SocialRoute: __FEATURE_F_139__
    ? lazyRoute(() => import('./screens-social.tsx').then((m) => m.SocialRoute))
    : undefined,
  DiscoveryRoute:
    __FEATURE_F_076__ || __FEATURE_F_026__
      ? lazyRoute(() => import('./screens-discovery.tsx').then((m) => m.DiscoveryRoute))
      : undefined,
  CommunityRoute: __COMMUNITY__
    ? lazyRoute(() => import('./screens-community.tsx').then((m) => m.CommunityRoute))
    : undefined,
  HealthRoute: __FEATURE_F_140__
    ? lazyRoute(() => import('./screens-health.tsx').then((m) => m.HealthRoute))
    : undefined,
  BodyRoute: __FEATURE_F_141__ ? lazyRoute(() => import('./screens-body.tsx').then((m) => m.BodyRoute)) : undefined,
  AdminRoute: lazyRoute(() => import('./screens-admin.tsx').then((m) => m.AdminRoute)),
  JournalRoute: JournalToday,
  WeeklyRoute: lazyRoute(() => import('./routes/WeeklySummary.tsx').then((m) => m.WeeklySummary)),
  HistoryRoute: lazyRoute(() => import('./routes/History.tsx').then((m) => m.History)),
  TodayRoute: __FEATURE_F_109__
    ? lazyRoute(() => import('./routes/TodayChecklist.tsx').then((m) => m.TodayChecklist))
    : undefined,
  ProgressRoute: __FEATURE_F_018__
    ? lazyRoute(() => import('./routes/ProgressHub.tsx').then((m) => m.ProgressHub))
    : undefined,
  journalBanners: __FEATURE_F_020__ ? [JournalBanner, ...(QuestionnairePrompt ? [QuestionnairePrompt] : [])] : [],
  DeleteFoodData,
  OnboardingSheet,
  RecallSheet: __FEATURE_F_121__ && __FEATURE_F_017__ && __FEATURE_F_018__ ? RecallSheet : undefined,
  LinkAccountDialog,
};

/** Loads every route chunk of these parts now (tests render routes synchronously after it). */
export function preloadRouteChunks(parts: AppParts = productionParts): Promise<unknown> {
  return Promise.all(Object.values(parts).map((part) => (part && 'preload' in part ? part.preload?.() : undefined)));
}
