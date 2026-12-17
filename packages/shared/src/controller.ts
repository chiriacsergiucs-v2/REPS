// The data controller's identity, platform-neutral part (ADR-027, ADR-015, ADR-032; WP-083): the placeholders, the
// identity shape and the pure parser of the four release values. The web reads them from VITE_CONTROLLER_* (apps/web/src/
// platform/controller.ts) and the phone from EXPO_PUBLIC_CONTROLLER_* (apps/mobile/src/platform/controller.ts); both hand
// the raw values to `parseControllerIdentity`. A value that cannot be shown on one line is a typed error, never trimmed
// into shape (QG-15). This file imports nothing.

export type ControllerField = 'name' | 'cui' | 'regCom' | 'contact';

/** The raw release values by field (all optional; unset or blank means "use the placeholder"). */
export type ControllerRaw = Readonly<Partial<Record<ControllerField, string | undefined>>>;

/**
 * Placeholders until the production release (owner, 2026-12-15, D-491). `regCom` and `contact` have no placeholder
 * value: the screens show a `t()` text for them instead ("în curs de înregistrare", the contact line), so no Romanian
 * text lives in configuration. A configured value equal to one of these texts still counts as a placeholder.
 */
export const CONTROLLER_PLACEHOLDER = {
  name: 'REPS',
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
export type ControllerFieldError = { kind: 'invalid'; field: ControllerField };

export type ControllerParse = { ok: true; value: ControllerIdentity } | { ok: false; error: ControllerFieldError };

// C0 and C1 control characters, including line breaks and tabs.
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u001f\u007f-\u009f]/;

/**
 * Parses the four values. Surrounding spaces are not part of a value (a blank value is unset); anything else is
 * kept exactly. The first malformed field, in field order, is the error.
 */
export function parseControllerIdentity(raw: ControllerRaw): ControllerParse {
  const read = (field: ControllerField): { ok: true; value: string | null } | { ok: false } => {
    const value = (raw[field] ?? '').trim();
    if (value === '') return { ok: true, value: null };
    if (CONTROL.test(value)) return { ok: false };
    return { ok: true, value };
  };
  const fields: ReadonlyArray<ControllerField> = ['name', 'cui', 'regCom', 'contact'];
  const values: Partial<Record<ControllerField, string | null>> = {};
  for (const field of fields) {
    const got = read(field);
    if (!got.ok) return { ok: false, error: { kind: 'invalid', field } };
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
