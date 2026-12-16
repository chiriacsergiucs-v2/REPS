// Sharing summaries (F-021, SCR-030, SCR-010 banner): which categories a connection shares now, from the
// server-confirmed grants only (D-322). Pure (EN-4).
import { CATEGORIES, type Category, type Connection } from './types.ts';

export function sharedCategories(grants: Connection['grants']): Category[] {
  return CATEGORIES.filter((category) => grants[category].state === 'shared');
}
