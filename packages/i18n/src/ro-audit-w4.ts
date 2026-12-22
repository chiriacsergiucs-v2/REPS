// Romanian text added by the mobile audit, wave W4 (session, consent, transfer). All wording is PROPOSED, for the copy
// review.
import { fill, type Params } from './index.ts';

export const roAuditW4 = {
  'inv.alreadyConnectedNoName': 'Ai deja o conexiune cu acest antrenor.',
} as const satisfies Record<string, string>;

/** The text of a wave W4 key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tAuditW4<K extends keyof typeof roAuditW4>(key: K, ...args: Params<typeof roAuditW4, K>): string {
  return fill(roAuditW4[key], args[0]);
}
