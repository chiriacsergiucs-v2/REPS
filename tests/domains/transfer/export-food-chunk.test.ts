// The food export is its own chunk: when it does not load, the read fails typed instead of never answering.
import { describe, expect, test, vi } from 'vitest';
import { transferData } from '@reps/domain-transfer';
import type { CivilDate } from '@reps/shared/time';

vi.mock('../../../packages/domain-transfer/src/data/export-food.ts', () => {
  throw new Error('chunk not found');
});

describe('exportFood', () => {
  test('a chunk that does not load is an unconfirmed read', async () => {
    const found = await transferData.exportFood('2026-12-01' as CivilDate, '2026-12-02' as CivilDate);
    expect(found).toEqual({ ok: false, error: { kind: 'unconfirmed' } });
  });
});
