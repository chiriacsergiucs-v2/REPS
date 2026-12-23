// The scan result keeps why a lookup failed, so the screen can show that failure's own read message.
import { expect, test } from 'vitest';
import { resolveScannedCode } from '../../../packages/domain-food/src/model/barcode.ts';

test('a failed lookup keeps its failure kind', async () => {
  const result = await resolveScannedCode('4006381333931', async () => ({ ok: false, error: { kind: 'truncated' } }));
  expect(result).toEqual({ kind: 'failed', error: { kind: 'truncated' } });
});
