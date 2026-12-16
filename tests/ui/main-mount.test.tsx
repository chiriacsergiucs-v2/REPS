// The entry mounts the app shell into #root (WP-022 replaced the WP-011 placeholder).
import { act } from 'react';
import { expect, test } from 'vitest';

test('the entry mounts the shell with its banner and main landmarks into #root', async () => {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(root);

  await act(async () => {
    await import('../../apps/web/src/main.tsx');
  });

  const main = root.ownerDocument.getElementById('main');
  expect(main?.tagName).toBe('MAIN');
  expect(root.contains(main)).toBe(true);
  expect(root.getElementsByTagName('header')).toHaveLength(1);
});
