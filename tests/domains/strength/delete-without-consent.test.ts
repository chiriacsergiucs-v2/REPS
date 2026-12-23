// ADR-044 (migration 20261231095400): without a current health consent a delete answers only the row, its deletion time
// and its revision. The adapters return that shape as it is; with a consent the whole record is still converted.
import { beforeEach, expect, test, vi } from 'vitest';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';

const door = vi.hoisted(() => ({ runCommand: vi.fn() }));
vi.mock('@reps/backend', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@reps/backend')>()),
  runCommand: door.runCommand,
}));

import { backendActivityServer } from '../../../packages/domain-strength/src/data/activity.ts';
import { backendServer } from '../../../packages/domain-strength/src/data/server.ts';
import { foodData } from '../../../packages/domain-food/src/data/index.ts';

const ID = 'ac000000-0000-4000-8000-000000000001' as Uuid;
const opts = {
  operationId: '0a000000-0000-4000-8000-000000000001' as OperationId,
  accountId: 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId,
};
const reduced = { id: ID, deletedAt: '2026-12-23T10:00:00+00:00', revision: 2 };

const deletes = {
  entry: () => foodData.deleteFoodEntry({ entryId: ID, baseRevision: 1 }, opts),
  water: () => foodData.deleteWaterEntry({ entryId: ID, baseRevision: 1, deleted: true }, opts),
  session: () => backendServer.setSessionDeleted({ sessionId: ID, baseRevision: 1, deleted: true }, opts),
  activity: () => backendActivityServer.setActivityDeleted({ activityId: ID, baseRevision: 1, deleted: true }, opts),
};

beforeEach(() => door.runCommand.mockReset());

test.each(Object.entries(deletes))('%s: the reduced answer is accepted and nothing is added', async (_, remove) => {
  door.runCommand.mockResolvedValue({ ok: true, value: reduced });
  expect(await remove()).toEqual({ ok: true, value: reduced });
});

test('with a consent the record is converted as before', async () => {
  door.runCommand.mockResolvedValue({ ok: true, value: { ...reduced, distanceM: '5000.50' } });
  expect(await deletes.activity()).toEqual({ ok: true, value: { ...reduced, distanceM: '5000.5' } });
  door.runCommand.mockResolvedValue({ ok: true, value: { ...reduced, sets: [{ id: ID, loadValue: '30.00' }] } });
  expect(await deletes.session()).toEqual({ ok: true, value: { ...reduced, sets: [{ id: ID, loadValue: '30' }] } });
});
