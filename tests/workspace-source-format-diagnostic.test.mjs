import { readFile } from 'node:fs/promises';
import { format, resolveConfig } from 'prettier';
import { expect, test } from 'vitest';

test('show the pinned formatter diff for source audit', async () => {
  const path = 'docs/research/dashboard/app/src/components/SourceAudit.tsx';
  const source = await readFile(path, 'utf8');
  const formatted = await format(source, { ...(await resolveConfig(path)), filepath: path });
  expect(source).toBe(formatted);
});
