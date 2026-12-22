// Romanian text added by the mobile audit, wave W3 (strength and coaching). All wording is PROPOSED, for the copy review.
import { fill, type Params } from './index.ts';

export const roAuditW3 = {
  'active.settingsFailed': 'Nu am putut citi setările exercițiilor: pauzele și notițele pot lipsi.',
  'active.settingsRetry': 'Reîncearcă setările',
} as const satisfies Record<string, string>;

/** The text of a wave W3 key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tAuditW3<K extends keyof typeof roAuditW3>(key: K, ...args: Params<typeof roAuditW3, K>): string {
  return fill(roAuditW3[key], args[0]);
}
