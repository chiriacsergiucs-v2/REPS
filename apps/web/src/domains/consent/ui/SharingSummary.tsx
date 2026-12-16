// CMP-170 SharingSummary (components.md; F-021): which categories a connection shares now, from the server-confirmed
// grants only (D-322). The client reads "Partajat: …" (SCR-030 rows); the trainer reads "Partajează cu tine: …" (SCR-030
// rows and the SCR-042 header). Nothing shared reads "Nimic partajat".
import type { ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import type { Category } from '../model/types.ts';
import { categoryList } from './format.ts';

export type SharingPerspective = 'client' | 'trainer';

export function sharingSummaryText(perspective: SharingPerspective, shared: ReadonlyArray<Category>): string {
  if (shared.length === 0) return t('conn.nothingShared');
  const key = perspective === 'client' ? 'conn.sharedWithTrainer' : 'conn.sharedWithYou';
  return t(key, { categories: categoryList(shared) });
}

export function SharingSummary({
  perspective,
  shared,
}: {
  perspective: SharingPerspective;
  shared: ReadonlyArray<Category>;
}): ReactElement {
  return <p>{sharingSummaryText(perspective, shared)}</p>;
}
