// Row "Task 798" of planning/test-gaps.md, web half (BR-024, consent): after nutrition is revoked and shared again, the
// SCR-045 rows read before the revoke never render again before the refetch answers.
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { FoodTrainerReads } from '@reps/domain-food';
import type { AccountId } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { ClientFoodDayScreen } from '../../../apps/web/src/domains/food/index.ts';
import { foodEntry } from '../fakes/coaching.ts';

afterEach(cleanup);

const CLIENT_ID = '0a0a0a0a-0000-4000-8000-0000000000a0' as AccountId;
const DAY = '2026-12-08' as CivilDate;

describe('SCR-045 re-share after a revoke', () => {
  test('BR-024 the old rows never show while the refetch is unanswered', async () => {
    let calls = 0;
    const data = {
      getClientFoodDay: () => {
        calls += 1;
        return calls === 1 ? Promise.resolve(ok([foodEntry(CLIENT_ID)])) : new Promise<never>(() => undefined);
      },
    } as unknown as FoodTrainerReads;
    const screenWith = (nutritionShared: boolean) => (
      <ClientFoodDayScreen
        data={data}
        clientId={CLIENT_ID}
        label="Ana"
        date={DAY}
        today={DAY}
        online
        nutritionShared={nutritionShared}
        backHref="/conexiuni"
        onDate={() => undefined}
        onBack={() => undefined}
      />
    );
    const view = render(screenWith(true));
    expect(await screen.findByText('Iaurt natural')).toBeTruthy();
    view.rerender(screenWith(false));
    expect(screen.getByText(t('error.denied'))).toBeTruthy();
    expect(screen.queryByText('Iaurt natural')).toBeNull();
    view.rerender(screenWith(true));
    expect(screen.queryByText('Iaurt natural')).toBeNull();
    expect(screen.queryByRole('list')).toBeNull();
    expect(calls).toBe(2);
  });
});
