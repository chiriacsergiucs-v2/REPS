// Tasks 789 and 833 (ledger A3-12): the base command-error messages of web food and strength, and sendOnce holding the
// operation id of a strength dialog until a definitive answer.
import { beforeEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { clearPendingStore } from '@reps/backend';
import { err, ok } from '@reps/shared/result';
import type { AccountId } from '@reps/shared/ids';
import { baseCommandMessage as food, commandMessage } from '../../../apps/web/src/domains/food/ui/shared.ts';
import {
  baseCommandMessage as strength,
  commandText,
  sendOnce,
} from '../../../apps/web/src/domains/strength/ui/shared.tsx';

beforeEach(() => clearPendingStore());

describe('command error messages', () => {
  test('strength unconfirmed is state.unconfirmed and food unconfirmed is the food form text', () => {
    expect(strength({ kind: 'unconfirmed' })).toBe('state.unconfirmed');
    expect(commandText({ kind: 'unconfirmed' })).toBe(t('state.unconfirmed'));
    expect(commandMessage({ kind: 'unconfirmed' })).toBe('food.form.unconfirmed');
  });

  test.each([
    ['offline', 'error.offlineWrite'],
    ['unauthenticated', 'auth.expired'],
    ['consent_required', 'consent.required'],
  ] as const)('%s is %s in both domains', (kind, key) => {
    expect(food({ kind })).toBe(key);
    expect(strength({ kind })).toBe(key);
    expect(commandMessage({ kind })).toBe(key);
  });

  test('a kind with no base message is left to the screen, else the generic error', () => {
    expect(food({ kind: 'denied' })).toBeNull();
    expect(strength({ kind: 'denied' })).toBeNull();
    expect(commandText({ kind: 'operation_conflict' })).toBe(t('error.generic'));
    expect(commandMessage({ kind: 'operation_conflict' })).toBe('error.generic');
  });
});

describe('sendOnce', () => {
  const me = 'me' as AccountId;
  const run = async (answer: string | null, payload: unknown = { name: 'x' }) => {
    let used = '';
    await sendOnce(me, 'createExercise', payload, async ({ operationId }) => {
      used = operationId;
      return answer === null ? ok(1) : err({ kind: answer });
    });
    return used;
  };

  test('a retry after an unconfirmed answer reuses the id, then a definitive answer forgets it', async () => {
    const first = await run('unconfirmed');
    expect(await run(null)).toBe(first);
    expect(await run(null)).not.toBe(first);
  });

  test('another payload gets a new id and a definitive refusal is not held', async () => {
    const first = await run('unconfirmed');
    expect(await run('unconfirmed', { name: 'y' })).not.toBe(first);
    const refused = await run('invalid', { name: 'z' });
    expect(await run(null, { name: 'z' })).not.toBe(refused);
  });
});
