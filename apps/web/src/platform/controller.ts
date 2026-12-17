// The data controller's identity from release configuration (ADR-027, ADR-015; WP-083). The firm's legal name, fiscal
// code (CUI), Trade Register number (Nr. Reg. Com.) and contact address are release values, never translation text:
// the owner sets them as GitHub environment variables on release day (owner action OA-17) and no code changes. Until
// then each field falls back to its placeholder (owner, 2026-12-15, D-491) and `isPlaceholder` says so; the Gate F
// checklist row (environments-and-operations.md §10) refuses a production release while it is true. There is no deploy
// guard (ADR-027 option A). A value that cannot be shown on one line is a typed error, never trimmed into shape
// (QG-15). vite.config.ts reads it at build time to refuse a malformed value. The pure parsing lives in
// @reps/shared/controller (ADR-032), shared with the phone.

import {
  CONTROLLER_PLACEHOLDER,
  parseControllerIdentity,
  type ControllerField,
  type ControllerIdentity,
} from '@reps/shared/controller';

export { CONTROLLER_PLACEHOLDER };
export type { ControllerField, ControllerIdentity };

/** The release settings, by name (all optional; unset or blank means "use the placeholder"). */
export interface ControllerEnv {
  readonly VITE_CONTROLLER_NAME?: string | undefined;
  readonly VITE_CONTROLLER_CUI?: string | undefined;
  readonly VITE_CONTROLLER_REG_COM?: string | undefined;
  readonly VITE_CONTROLLER_CONTACT?: string | undefined;
}

/** The setting that carries each field. */
export const CONTROLLER_SETTINGS: Readonly<Record<ControllerField, keyof ControllerEnv>> = {
  name: 'VITE_CONTROLLER_NAME',
  cui: 'VITE_CONTROLLER_CUI',
  regCom: 'VITE_CONTROLLER_REG_COM',
  contact: 'VITE_CONTROLLER_CONTACT',
};

/** A configured value that cannot be shown as given: a line break or another control character. */
export type ControllerConfigError = { kind: 'invalid'; field: ControllerField; setting: keyof ControllerEnv };

export type ControllerResult = { ok: true; value: ControllerIdentity } | { ok: false; error: ControllerConfigError };

/** Reads the four settings with the shared parser; an error names the setting that carries the bad field. */
export function readControllerIdentity(env: ControllerEnv): ControllerResult {
  const parsed = parseControllerIdentity({
    name: env.VITE_CONTROLLER_NAME,
    cui: env.VITE_CONTROLLER_CUI,
    regCom: env.VITE_CONTROLLER_REG_COM,
    contact: env.VITE_CONTROLLER_CONTACT,
  });
  if (parsed.ok) return parsed;
  const { field } = parsed.error;
  return { ok: false, error: { kind: 'invalid', field, setting: CONTROLLER_SETTINGS[field] } };
}
