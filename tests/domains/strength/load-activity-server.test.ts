// Task 88 (D-481): loadActivityServer loads the activity adapter once; a second call returns the same promise.
import { describe, expect, test } from 'vitest';
import { backendActivityServer } from '../../../packages/domain-strength/src/data/activity.ts';
import { loadActivityServer } from '@reps/domain-strength/data';

describe('D-481 loadActivityServer', () => {
  test('resolves to the backend adapter and a second call returns the same promise', async () => {
    const first = loadActivityServer();
    const second = loadActivityServer();
    expect(second).toBe(first);
    expect(await first).toBe(backendActivityServer);
    expect(loadActivityServer()).toBe(first);
  });
});
