// SCR-062 (Task 88): the activity adapter's chunk fails to load once; "Încearcă din nou" on the route loads it again
// (loadActivityServer(onFailed) with the lazy routes' forgetOnRetry).
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tActivity } from '../../../packages/i18n/src/ro-activity.ts';
import { ok } from '@reps/shared/result';
import { fakeStrength } from '../../find-it/fakes/strength.ts';
import { renderStrength, resetStrength } from '../../find-it/strength/strength-render.tsx';
import '../../find-it/modules/strength.ts';

const chunk = vi.hoisted(() => ({ loads: 0 }));
vi.mock('../../../packages/domain-strength/src/data/activity.ts', () => {
  chunk.loads += 1;
  if (chunk.loads === 1) throw new Error('the chunk did not load');
  return { backendActivityServer: { listActivities: async () => ok([]) } };
});

test('a failed activity load is tried again by Retry', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  renderStrength({ route: '/antrenamente/activitate', strength: fakeStrength() });
  const retry = await screen.findByRole('button', { name: t('action.retry') });
  expect(chunk.loads).toBe(1);
  await userEvent.setup().click(retry);
  expect(await screen.findByText(tActivity('activity.empty'))).toBeTruthy();
  expect(chunk.loads).toBe(2);
  await resetStrength();
  vi.restoreAllMocks();
});
