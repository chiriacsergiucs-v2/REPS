// FIT activity records from a decoded file (Task 275, was PT-527; PF-036, F-126). The model is pure (EN-4): it takes the
// structure the device's FIT decoder hands over (apps/web/src/platform/fit-file, `fit-file-parser` 6.2.12, strict mode
// with the CRC check on, so a damaged file never reaches this function as partial data) and turns it into typed
// records: one per session, with start, duration, distance and energy where the file has them. No upload, no storage of
// the file, no network call (EN-5). A value that is present but not a finite non-negative number refuses the whole file;
// nothing is clamped (ADR-012, QG-15). No value of the file is logged (QG-05): an error carries a kind and, for a bad
// value, the field name only.
import { canonicalDecimal, type Decimal } from '@reps/shared/decimal';
import { err, ok, type Result } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import type { FitActivity, FitDecoded, FitError } from './types.ts';

const FALLBACK_SOURCE = 'fit';

type FitActivityField = 'startedAt' | 'durationSeconds' | 'distanceM' | 'energyKcal';

/** A reading that is absent is null; one that is present but negative or not finite is a typed error. */
function reading(value: unknown, field: FitActivityField): Result<number | null, FitError> {
  if (value === undefined || value === null) return ok(null);
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return err({ kind: 'fit_invalid_value', field });
  }
  return ok(value);
}

/** Whole seconds: a FIT timer holds fractions of a second; the stored count is whole seconds (nearest). */
const wholeSeconds = (seconds: number): number => Math.round(seconds);
/** Metres and kilocalories to two decimals as a canonical decimal string (D-408). */
const decimal = (value: number): Decimal => canonicalDecimal(value.toFixed(2));

/**
 * The records of one decoded FIT activity file. `fit_no_activity`: a valid file with no session; `fit_invalid_value`: a
 * session without a start, or with a negative or non-numeric duration, distance or energy. The first error ends the
 * read; there is no partial list.
 */
export function fitActivitiesFrom(decoded: FitDecoded): Result<FitActivity[], FitError> {
  const sessions = decoded.sessions ?? [];
  if (sessions.length === 0) return err({ kind: 'fit_no_activity' });
  const manufacturer = decoded.file_ids?.[0]?.manufacturer;
  const source = typeof manufacturer === 'string' && manufacturer.trim() !== '' ? manufacturer : FALLBACK_SOURCE;
  const records: FitActivity[] = [];
  for (const session of sessions) {
    const start = session.start_time;
    if (!(start instanceof Date) || Number.isNaN(start.getTime())) {
      return err({ kind: 'fit_invalid_value', field: 'startedAt' });
    }
    const duration = reading(session.total_timer_time ?? session.total_elapsed_time, 'durationSeconds');
    if (!duration.ok) return duration;
    const distance = reading(session.total_distance, 'distanceM');
    if (!distance.ok) return distance;
    const energy = reading(session.total_calories, 'energyKcal');
    if (!energy.ok) return energy;
    const startedAt = start.toISOString() as Instant;
    const sport = typeof session.sport === 'string' ? session.sport : null;
    records.push({
      source,
      // The same file read again gives the same reference, so the database skips it as a duplicate (C-TR-13).
      sourceRef: `${source}:${startedAt}:${sport ?? 'unknown'}`,
      startedAt,
      sport,
      durationSeconds: duration.value === null ? null : wholeSeconds(duration.value),
      distanceM: distance.value === null ? null : decimal(distance.value),
      energyKcal: energy.value === null ? null : decimal(energy.value),
    });
  }
  return ok(records);
}
