// identity public surface (domains.md › Public interfaces; F-001). Other areas reach identity only through this file
// (EN-3).
export type {
  AppSetting,
  AppSettingKey,
  AppSettings,
  ConsentStatus,
  HealthConsent,
  Profile,
  Session,
  SignInError,
} from './model/index.ts';
export { consentStatus, HEALTH_CONSENT_VERSION, latestConsent, validateCode, validateEmail } from './model/index.ts';
export { identityData, type IdentityData } from './data/index.ts';
export { AccountScreen, AdminScreen, ConsentScreen, SignInScreen } from './ui/index.ts';
