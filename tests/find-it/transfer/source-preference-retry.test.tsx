// Audit P1-40: the preferred activity source keeps one operation id while its answer is unknown, and takes a new one
// after a definitive answer.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import { formatSource } from '@reps/app-core/transfer';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import type { ActivityData } from '@reps/domain-transfer';
import type { StoredActivity } from '@reps/domain-transfer/model';
import { ActivitySourceScreen } from '../../../apps/web/src/domains/transfer/ui/ActivitySourceScreen.tsx';
import type { ActivityContext } from '../../../apps/web/src/domains/transfer/ui/activity-context.ts';
import { axeViolations } from '../setup.tsx';
import '../modules/transfer.ts';

beforeEach(() => clearPendingStore());

const stored = (source: string, ref: string): StoredActivity => ({
  id: ref as Uuid,
  source,
  sourceRef: ref,
  startedAt: '2026-12-01T08:00:00.000Z' as Instant,
  durationSeconds: 90,
  distanceM: null,
  energyKcal: null,
});

describe('the preferred source retry', () => {
  test('a lost answer is retried with the same operation id, a later choice takes a new one', async () => {
    const ids: OperationId[] = [];
    const data = {
      listActivities: async () => ok([stored('Garmin', 'a'), stored('Polar', 'b')]),
      listPreferences: async () => ok([]),
      setPreference: async (
        pref: { activityKind: string; preferredSource: string },
        opts: { operationId: OperationId },
      ) => {
        ids.push(opts.operationId);
        return ids.length === 1 ? err({ kind: 'unconfirmed' as const }) : ok(pref);
      },
    } as unknown as ActivityData;
    const ctx = {
      data,
      accountId: 'a' as AccountId,
      online: true,
      nav: { importFile: '/cont/activitati/import', href: (path: string) => path },
    } as unknown as ActivityContext;
    const user = userEvent.setup();
    render(<ActivitySourceScreen ctx={ctx} />);

    await user.click(await screen.findByRole('radio', { name: formatSource('Polar') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('activitySource.source.failed'));
    await user.click(screen.getByRole('radio', { name: formatSource('Polar') }));
    expect(await screen.findByText(t('activitySource.source.saved'))).toBeTruthy();
    await user.click(screen.getByRole('radio', { name: formatSource('Garmin') }));
    await screen.findByText(t('activitySource.source.saved'));

    expect(ids).toHaveLength(3);
    expect(ids[1]).toBe(ids[0]);
    expect(ids[2]).not.toBe(ids[0]);
    expect(await axeViolations()).toEqual([]);
  });
});
