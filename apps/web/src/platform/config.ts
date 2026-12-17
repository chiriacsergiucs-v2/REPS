// Public build settings (ADR-015, ADR-021). Only values that are safe in the bundle live here: the backend URL and its
// publishable key (WP-025) and the data controller's identity (ADR-027, WP-083); no secret is ever a VITE_ variable
// (T-177 scans src/ and dist/).
import { readControllerIdentity } from './controller.ts';

export const config = {
  /** The path the app is served under, e.g. '/REPS/' (ADR-018). */
  basePath: import.meta.env.BASE_URL,
  /** The commit this build was made from (CI sets VITE_BUILD_SHA); shown to the update check (D-428). */
  buildSha: import.meta.env.VITE_BUILD_SHA ?? 'dev',
  /**
   * This build's number for the minimum-version check (C-PL-05, D-450): an integer the release sets in VITE_CLIENT_BUILD;
   * 0 when unset, which every minimum of 0 supports. A value that is not a whole number is read as 0.
   */
  clientBuild: Number.isInteger(Number(import.meta.env.VITE_CLIENT_BUILD))
    ? Number(import.meta.env.VITE_CLIENT_BUILD)
    : 0,
  production: import.meta.env.PROD,
  /** The backend URL; empty when the build has none (the app then stays signed out and sends nothing). */
  backendUrl: import.meta.env.VITE_BACKEND_URL ?? '',
  /** The backend's publishable key (row-level security decides every read and write, ADR-009). */
  backendKey: import.meta.env.VITE_BACKEND_PUBLISHABLE_KEY ?? '',
  /**
   * The data controller's legal name, CUI, Reg. Com. number and contact (ADR-027), or the placeholders until the release
   * sets them (D-491). The build refuses a malformed value (vite.config.ts), so an error here is a programming fault.
   */
  controller: readControllerIdentity(import.meta.env),
} as const;
