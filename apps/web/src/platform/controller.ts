// The data controller's identity from release configuration (ADR-027, ADR-015; WP-083). The firm's legal name, fiscal
// code (CUI), Trade Register number (Nr. Reg. Com.) and contact address are release values, never translation text:
// the owner sets them as GitHub environment variables on release day (owner action OA-17) and no code changes. Until
// then each field falls back to its placeholder (owner, 2026-12-15, D-491) and `isPlaceholder` says so; the Gate F
// checklist row (environments-and-operations.md §10) refuses a production release while it is true. There is no deploy
// guard (ADR-027 option A). A value that cannot be shown on one line is a typed error, never trimmed into shape
// (QG-15). This file imports nothing: vite.config.ts reads it at build time to refuse a malformed value.

/** The release settings, by name (all optional; unset or blank means "use the placeholder"). */
export interface ControllerEnv {
  readonly VITE_CONTROLLER_NAME?: string | undefined;
  readonly VITE_CONTROLLER_CUI?: string | undefined;
  readonly VITE_CONTROLLER_REG_COM?: string | undefined;
  readonly VITE_CONTROLLER_CONTACT?: string | undefined;
}

export type ControllerField = 'name' | 'cui' | 'regCom' | 'contact';

/** The setting that carries each field. */
export const CONTROLLER_SETTINGS: Readonly<Record<ControllerField, keyof ControllerEnv>> = {
  name: 'VITE_CONTROLLER_NAME',
  cui: 'VITE_CONTROLLER_CUI',
  regCom: 'VITE_CONTROLLER_REG_COM',
  contact: 'VITE_CONTROLLER_CONTACT',
};

/**
 * Placeholders until the production release (owner, 2026-12-15, D-491). `regCom` and `contact` have no placeholder
 * value: the screens show a `t()` text for them instead ("în curs de înregistrare", the contact line), so no Romanian
 * text lives in configuration. A configured value equal to one of these texts still counts as a placeholder.
 */
export const CONTROLLER_PLACEHOLDER = {
  name: 'RitM',
  cui: '12344567',
  regComText: 'în curs de înregistrare',
} as const;

/** The identity the notice and the About screen show. */
export interface ControllerIdentity {
  /** The legal name, or the placeholder name. */
  readonly name: string;
  /** The fiscal code (CUI), or the placeholder code. */
  readonly cui: string;
  /** The Trade Register number; null while the firm is being registered (shown as `legal.regComPending`). */
  readonly regCom: string | null;
  /** How to reach the controller (an address); null until one is set (shown as `legal.contactPending`). */
  readonly contact: string | null;
  /** The fields still on their placeholder, in field order. */
  readonly placeholders: ReadonlyArray<ControllerField>;
  /** True while any field is a placeholder: the release checklist row is not satisfied (ADR-027). */
  readonly isPlaceholder: boolean;
}

/** A configured value that cannot be shown as given: a line break or another control character. */
export type ControllerConfigError = { kind: 'invalid'; field: ControllerField; setting: keyof ControllerEnv };

export type ControllerResult = { ok: true; value: ControllerIdentity } | { ok: false; error: ControllerConfigError };

// C0 and C1 control characters, including line breaks and tabs.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

/**
 * Reads the four settings. Surrounding spaces are not part of a value (a blank setting is unset); anything else is
 * kept exactly. The first malformed field, in field order, is the error.
 */
export function readControllerIdentity(env: ControllerEnv): ControllerResult {
  const read = (field: ControllerField): { ok: true; value: string | null } | { ok: false } => {
    const raw = env[CONTROLLER_SETTINGS[field]];
    const value = (raw ?? '').trim();
    if (value === '') return { ok: true, value: null };
    if (CONTROL.test(value)) return { ok: false };
    return { ok: true, value };
  };
  const fields: ReadonlyArray<ControllerField> = ['name', 'cui', 'regCom', 'contact'];
  const values: Partial<Record<ControllerField, string | null>> = {};
  for (const field of fields) {
    const got = read(field);
    if (!got.ok) return { ok: false, error: { kind: 'invalid', field, setting: CONTROLLER_SETTINGS[field] } };
    values[field] = got.value;
  }
  const name = values.name ?? CONTROLLER_PLACEHOLDER.name;
  const cui = values.cui ?? CONTROLLER_PLACEHOLDER.cui;
  const given = values.regCom ?? null;
  const regCom =
    given !== null && given.toLocaleLowerCase('ro-RO') !== CONTROLLER_PLACEHOLDER.regComText ? given : null;
  const contact = values.contact ?? null;
  const placeholder: Record<ControllerField, boolean> = {
    name: name === CONTROLLER_PLACEHOLDER.name,
    cui: cui === CONTROLLER_PLACEHOLDER.cui,
    regCom: regCom === null,
    contact: contact === null,
  };
  const placeholders = fields.filter((field) => placeholder[field]);
  return { ok: true, value: { name, cui, regCom, contact, placeholders, isPlaceholder: placeholders.length > 0 } };
}
