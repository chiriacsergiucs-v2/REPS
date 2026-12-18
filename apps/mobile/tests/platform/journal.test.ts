// Task 715 (D-729 catch-up for Task 708): the ids and the connection state the journal screens take from the platform
// folder. The ids are UUIDs made through the shimmed operation id; the pending runner is the backend package's.
import { pendingKey as backendPendingKey, runWithPending as backendRunWithPending } from '@reps/backend';

jest.mock('../../src/platform/network.ts', () => ({ isOnline: jest.fn(() => true) }));
jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: jest.fn(() => '22222222-2222-4222-8222-222222222222'),
}));

import { deviceIsOnline, newCommandId, newId, pendingKey, runWithPending } from '../../src/platform/journal.ts';
import { newOperationId } from '../../src/platform/commands.ts';
import { isOnline } from '../../src/platform/network.ts';

describe('journal platform helpers', () => {
  it('re-exports the backend package pending runner and key', () => {
    expect(runWithPending).toBe(backendRunWithPending);
    expect(pendingKey).toBe(backendPendingKey);
  });
  it('makes command ids and record ids through the shimmed operation id', () => {
    expect(newCommandId()).toBe('22222222-2222-4222-8222-222222222222');
    expect(newId()).toBe('22222222-2222-4222-8222-222222222222');
    expect(newOperationId).toHaveBeenCalledTimes(2);
  });
  it('reports the device connection state at this moment', () => {
    expect(deviceIsOnline()).toBe(true);
    (isOnline as jest.Mock).mockReturnValueOnce(false);
    expect(deviceIsOnline()).toBe(false);
  });
});
