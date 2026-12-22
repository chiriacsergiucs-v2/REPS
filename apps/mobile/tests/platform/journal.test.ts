// Task 715 (D-729 catch-up for Task 708): the ids the journal screens take from the platform folder. The ids are UUIDs made through the shimmed operation id; the pending runner is the backend package's.
import { pendingKey as backendPendingKey, runWithPending as backendRunWithPending } from '@reps/backend';

jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: jest.fn(() => '22222222-2222-4222-8222-222222222222'),
}));

import { newId, pendingKey, runWithPending } from '../../src/platform/journal.ts';
import { newOperationId } from '../../src/platform/commands.ts';

describe('journal platform helpers', () => {
  it('re-exports the backend package pending runner and key', () => {
    expect(runWithPending).toBe(backendRunWithPending);
    expect(pendingKey).toBe(backendPendingKey);
  });
  it('makes record ids through the shimmed operation id', () => {
    expect(newId()).toBe('22222222-2222-4222-8222-222222222222');
    expect(newOperationId).toHaveBeenCalledTimes(1);
  });
});
