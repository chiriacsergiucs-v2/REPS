// Body measurement model (Task 356, ADR-058; Question 122). Pure: the database decides what is stored (ADR-009); these
// rules name a refusal before a save. No value is rounded or clamped (ADR-012).
import { parseDecimalRo, toScaled, type Decimal } from '@reps/shared/decimal';
import type { CommonCommandError, Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok, type Result } from '@reps/shared/result';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';

export const MEASUREMENT_KINDS = ['waist', 'hips', 'chest', 'upper_arm', 'thigh', 'neck', 'body_fat'] as const;
export type MeasurementKind = (typeof MEASUREMENT_KINDS)[number];
export type MeasurementUnit = 'cm' | '%';

export const unitOf = (kind: MeasurementKind): MeasurementUnit => (kind === 'body_fat' ? '%' : 'cm');

/** The copy key of a kind's name (`@reps/i18n/body`); no label is written here. */
export const kindKey = (kind: MeasurementKind): `body.kind.${MeasurementKind}` => `body.kind.${kind}`;

export type Measurement = {
  id: Uuid;
  clientId: AccountId;
  kind: MeasurementKind;
  value: Decimal;
  unit: MeasurementUnit;
  journalDate: CivilDate;
  entryZone: IanaZone;
  deletedAt: Instant | null;
  revision: number;
};

export type MeasurementInput = {
  kind: MeasurementKind;
  value: Decimal;
  unit: MeasurementUnit;
  journalDate: CivilDate;
  entryZone: IanaZone;
};

export type MeasurementField = 'kind' | 'unit' | 'value' | 'journalDate' | 'entryZone' | 'baseRevision';
export type MeasurementError = Invalid<MeasurementField> | NotFound | StaleRevision<Measurement> | CommonCommandError;

/** The database's limit of 20 digits on each side of the decimal mark. */
const STORABLE = /^[0-9]{1,20}(\.[0-9]{1,20})?$/;

/** "37,5" is 37.5; empty, letters, zero, a negative value or a body fat above 100 is refused with its code. */
export function validateMeasurementValue(kind: MeasurementKind, raw: string): Result<Decimal, Invalid<'value'>> {
  const refuse = (code: 'not_a_number' | 'positive' | 'too_large') =>
    err<Invalid<'value'>>({ kind: 'invalid', field: 'value', code });
  const parsed = parseDecimalRo(raw);
  if (!parsed.ok) return refuse('not_a_number');
  if (parsed.value.startsWith('-') || parsed.value === '0') return refuse('positive');
  if (!STORABLE.test(parsed.value)) return refuse('too_large');
  const { units, scale } = toScaled(parsed.value);
  if (kind === 'body_fat' && units > 100n * 10n ** BigInt(scale)) return refuse('too_large');
  return ok(parsed.value);
}

export type MeasurementErrorKey =
  | 'body.error.value'
  | 'body.error.valueTooLarge'
  | 'body.error.date'
  | 'body.error.stale'
  | 'body.error.notFound'
  | 'body.error.consent'
  | 'body.error.offline'
  | 'body.error.unconfirmed'
  | 'body.error.signedOut'
  | 'body.error.generic';

/** The copy key of a typed refusal (QG-15). */
export function measurementErrorKey(error: { kind: string; field?: string; code?: string }): MeasurementErrorKey {
  if (error.kind === 'invalid') {
    if (error.field === 'value') return error.code === 'too_large' ? 'body.error.valueTooLarge' : 'body.error.value';
    return error.field === 'journalDate' ? 'body.error.date' : 'body.error.generic';
  }
  if (error.kind === 'stale_revision') return 'body.error.stale';
  if (error.kind === 'not_found') return 'body.error.notFound';
  if (error.kind === 'consent_required') return 'body.error.consent';
  if (error.kind === 'unconfirmed') return 'body.error.unconfirmed';
  if (error.kind === 'unauthenticated') return 'body.error.signedOut';
  return error.kind === 'offline' ? 'body.error.offline' : 'body.error.generic';
}

/** The kinds that have entries, in the list's order, each with its entries newest journal date first. */
export function groupByKind(all: readonly Measurement[]): { kind: MeasurementKind; entries: Measurement[] }[] {
  return MEASUREMENT_KINDS.map((kind) => ({
    kind,
    entries: all.filter((m) => m.kind === kind).sort((a, b) => b.journalDate.localeCompare(a.journalDate)),
  })).filter((group) => group.entries.length > 0);
}
