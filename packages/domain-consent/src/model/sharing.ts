// Sharing summaries (F-021, SCR-030, SCR-010 banner): which categories a connection shares now, from the
// server-confirmed grants only (D-322). Pure (EN-4).
import { CATEGORIES, type Category, type Connection } from './types.ts';

/** The trainer's private label for the client (D-318), else the client's name, else the account email. */
export function connectionLabel(c: Pick<Connection, 'clientLabel' | 'clientName' | 'clientEmail'>): string {
  return c.clientLabel ?? c.clientName ?? c.clientEmail;
}

export function sharedCategories(grants: Connection['grants']): Category[] {
  return CATEGORIES.filter((category) => grants[category].state === 'shared');
}
