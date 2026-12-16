// T-310 (WP-065, G-144; D-502): the shared command-message mappers of the journal domains answer `consent_required`
// with the approved consent message, never the generic error; the consent controller line follows the release settings.
import { describe, expect, test } from 'vitest';
import { goalMessage } from '../../../apps/web/src/domains/food/ui/GoalForm.tsx';
import { commandMessage } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { controllerLine } from '../../../apps/web/src/domains/identity/ui/ConsentScreen.tsx';
import { commandText } from '../../../apps/web/src/domains/strength/ui/shared.tsx';
import { readControllerIdentity } from '../../../apps/web/src/platform/controller.ts';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';

const refused = { kind: 'consent_required' } as const;

describe('T-310 consent_required messages', () => {
  test('food commands show the consent message', () => {
    expect(commandMessage(refused)).toBe('consent.required');
  });
  test("an own goal shows the consent message; a trainer's goal names the client's consent", () => {
    expect(goalMessage(refused)).toBe('consent.required');
    expect(goalMessage(refused, 'tfood.goal.clientConsent')).toBe('tfood.goal.clientConsent');
  });
  test('strength commands show the consent message', () => {
    expect(commandText(refused)).toBe(t('consent.required'));
  });
  test('the controller line keeps the approved placeholder wording until the release settings name the firm', () => {
    expect(controllerLine(readControllerIdentity({}))).toBe(
      'Operator: RitM (denumire provizorie). Datele firmei vor fi afișate înainte de lansare.',
    );
    expect(controllerLine(readControllerIdentity({ VITE_CONTROLLER_NAME: 'Exemplu Sport SRL' }))).toBe(
      'Operator: Exemplu Sport SRL.',
    );
  });
});
