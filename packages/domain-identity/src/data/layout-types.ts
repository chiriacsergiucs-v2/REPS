// The dashboard layout record of C-ID-13 and C-ID-14 (F-098, ADR-033, Task 758). In data/, not model/: it carries the
// shared dashboard model's types, which EN-4 keeps out of a domain model (docs/flow-04/domains.md EN-4).
import type { DashboardLayout, LayoutError, Surface } from '@reps/shared/dashboard';
import type { Invalid, NotFound, StaleRevision } from '@reps/shared/errors';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

/**
 * The account's stored layout of one surface and its revision, the base of the next save (ADR-012). Not journal data:
 * a trainer never reads it (BR-051).
 */
export type DashboardLayoutRecord = {
  surface: Surface;
  layout: DashboardLayout;
  revision: number;
  updatedAt: Instant;
};

/**
 * A refused layout (BR-050): `field` is `layout` with `code` one of the `LayoutError` kinds and its detail, or
 * `baseRevision` (`no_row`) and `surface`.
 */
export type LayoutRefusal = Invalid<'layout' | 'baseRevision' | 'surface'> & Partial<Omit<LayoutError, 'kind'>>;

/** A layout saved under a name (C-ID-23, ADR-054), beside the current one. */
export type NamedLayout = DashboardLayoutRecord & { id: Uuid; name: string };

/** A refused named save: `name` is `required`, `too_long`, `duplicate` or `too_many`; or a refused layout (BR-050). */
export type NamedLayoutRefusal =
  Invalid<'name' | 'layout' | 'surface' | 'operationId'> | NotFound | StaleRevision<NamedLayout>;
