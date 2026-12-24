// Romanian text added by the mobile audit, wave W4 (session, consent, transfer). All wording is PROPOSED, for the copy
// review.
import { fill, type Params } from './index.ts';

export const roAuditW4 = {
  'inv.alreadyConnectedNoName': 'Ai deja o conexiune cu acest antrenor.',
  'a11y.waterAdded': 'Adăugat: {item}',
  'a11y.codeIssued': 'Cod nou emis pentru {item}',
  'food.goals.proteinOptional': 'Proteine (g, opțional)',
  'food.goals.carbsOptional': 'Carbohidrați (g, opțional)',
  'food.goals.fatOptional': 'Grăsimi (g, opțional)',
  'activity.noteOptional': 'Notiță (opțional)',
  'form.positive': 'Introdu un număr mai mare decât zero.',
  'form.zeroOrMore': 'Introdu un număr, zero sau mai mare.',
  'form.dateNeeded': 'Alege o dată.',
  'form.choiceNeeded': 'Alege o opțiune.',
} as const satisfies Record<string, string>;

/** The text of a wave W4 key; `{name}` placeholders are filled from `params` (never parsed as markup). */
export function tAuditW4<K extends keyof typeof roAuditW4>(key: K, ...args: Params<typeof roAuditW4, K>): string {
  return fill(roAuditW4[key], args[0]);
}
