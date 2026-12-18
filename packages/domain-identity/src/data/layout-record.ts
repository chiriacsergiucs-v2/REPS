// C-ID-13 and C-ID-14 answers (F-098, ADR-033, Task 758): the server's layout record, checked by the shared model's shape
// rules (C-PL-06). Its own module so the identity data loads it on demand, outside the start bundle (D-481).
import { parseLayout } from '@reps/shared/dashboard';
import { err, ok, type Result } from '@reps/shared/result';
import type { Invalid } from '@reps/shared/errors';
import type { Instant } from '@reps/shared/time';
import type { DashboardLayoutRecord } from './layout-types.ts';

/** The server's record, with its layout checked by the shared model's shape rules (C-PL-06). */
export function toLayoutRecord(raw: unknown): Result<DashboardLayoutRecord, Invalid<'layout'>> {
  const row = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const layout = parseLayout(row.layout);
  if (!layout.ok) return layout;
  if (typeof row.revision !== 'number' || (row.surface !== 'client_home' && row.surface !== 'trainer_home'))
    return err({ kind: 'invalid', field: 'layout', code: 'shape' });
  return ok({
    surface: row.surface,
    layout: layout.value,
    revision: row.revision,
    updatedAt: String(row.updatedAt) as Instant,
  });
}
