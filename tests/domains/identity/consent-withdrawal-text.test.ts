// The withdrawal texts say that a trainer who keeps access still reads the journal (ADR-044 point 4; owner decision
// 2026-12-24), and the changed consent text carries a new version (ADR-028, D-494).
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { HEALTH_CONSENT_VERSION } from '../../../apps/web/src/domains/identity/index.ts';

const TRAINER =
  'Antrenorul căruia i-ai dat acces poate vedea în continuare ce ai partajat din jurnal, cât timp nu retragi accesul.';

describe('health consent withdrawal text', () => {
  test('the consent step and the withdrawal dialog carry the trainer sentence', () => {
    expect(t('consent.withdraw')).toContain(TRAINER);
    expect(t('account.consent.withdrawBody')).toContain(TRAINER);
  });

  test('the changed text has a new consent version', () => {
    expect(HEALTH_CONSENT_VERSION).toBe('ro-2026-12-24');
  });
});
