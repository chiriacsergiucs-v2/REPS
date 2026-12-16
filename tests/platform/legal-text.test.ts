// T-298 (ADR-027 decision 4, operating-model §7.2 item 4; WP-083): the privacy notice and About texts carry no firm
// value and no invented fact. The firm's name, CUI, Reg. Com. number and contact come only from release configuration,
// never from the translation table; the draft states no retention period, deadline or address that no decision gives.
import { describe, expect, test } from 'vitest';
import { CONTROLLER_PLACEHOLDER } from '../../apps/web/src/platform/controller.ts';
import { roLegal } from '../../apps/web/src/platform/i18n/ro-legal.ts';

const texts = Object.entries(roLegal);

describe('T-298 legal texts hold labels and decided facts only', () => {
  test('T-298 no firm value lives in the translation table (ADR-027)', () => {
    for (const [key, text] of texts) {
      expect(text, key).not.toContain(CONTROLLER_PLACEHOLDER.cui);
      expect(text, key).not.toMatch(/\bRitM\b/);
      expect(text, key).not.toMatch(/\bJ\d{2}\/|\bRO\d{4,}|@/);
    }
  });

  test('T-298 no period or deadline is stated: retention is "until the account is deleted" (D-488, OPEN-403)', () => {
    for (const [key, text] of texts) {
      expect(text, key).not.toMatch(/\d+\s*(?:de\s+)?(?:zile|zi|luni|lună|ani|an|ore|săptămâni)\b/i);
    }
    expect(roLegal['legal.retention.body']).toContain('până la ștergerea contului');
  });

  test('T-298 the notice names the decided processors, the EU region and the email provider still being chosen', () => {
    expect(roLegal['legal.recipients.backend']).toMatch(/Supabase.*Uniunea Europeană/);
    expect(roLegal['legal.recipients.host']).toContain('GitHub Pages');
    expect(roLegal['legal.recipients.email']).toContain('în curs de alegere');
  });

  test('T-298 the rights of LEG-04 and LEG-11 are listed, with withdrawal from Cont and the supervisory authority', () => {
    const rights = roLegal['legal.rights.body'];
    for (const word of ['acces', 'rectificare', 'ștergere', 'restricționarea', 'portabilitate', 'opoziție', 'retrage'])
      expect(rights).toContain(word);
    expect(roLegal['legal.basis.body']).toContain('din Cont');
    expect(roLegal['legal.rights.complaint']).toContain('ANSPDCP');
  });
});
