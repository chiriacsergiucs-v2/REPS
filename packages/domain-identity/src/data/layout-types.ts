// The dashboard layout record of C-ID-13 and C-ID-14 (F-098, ADR-033, Task 758). In data/, not model/: it carries the
// shared dashboard model's types, which EN-4 keeps out of a domain model (docs/flow-04/domains.md EN-4).
import type { DashboardLayout, LayoutError, Surface } from '@reps/shared/dashboard';
import type { Invalid } from '@reps/shared/errors';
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
