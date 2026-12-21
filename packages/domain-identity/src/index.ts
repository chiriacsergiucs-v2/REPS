// @reps/domain-identity: the platform-neutral model and data of the identity domain (ADR-032, Task 704b; source-only, no UI). Other
// areas reach it only through this index (EN-3); the web app adds the screens in apps/web/src/domains/identity/index.ts.
export type {
  AppSetting,
  AppSettingKey,
  AppSettings,
  ConsentStatus,
  HealthConsent,
  Profile,
  RecallState,
  Session,
  SignInError,
} from './model/index.ts';
export {
  consentStatus,
  HEALTH_CONSENT_VERSION,
  latestConsent,
  recallDue,
  validateCode,
  validateEmail,
} from './model/index.ts';
export { identityData, type DashboardLayoutRecord, type IdentityData, type LayoutRefusal } from './data/index.ts';
export {
  createDashboardController,
  type DashboardContext,
  type DashboardController,
  type DashboardLayoutData,
  type DashboardLayoutStore,
  type DashboardPlatform,
  type DashboardReadContext,
  type DashboardSnapshot,
  type DashboardSync,
} from './data/index.ts';
