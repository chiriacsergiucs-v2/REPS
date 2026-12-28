// Task 911: the sideload APK workflow reads the repository only and publishes the file it built.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const workflow = readFileSync('.github/workflows/android-apk.yml', 'utf8');

test('the APK workflow can be started by hand, is read-only and keeps its APK', () => {
  expect(workflow).toMatch(/workflow_dispatch/);
  expect(workflow).toMatch(/permissions:\s*\n\s+contents: read/);
  expect(workflow).toMatch(/upload-artifact@[0-9a-f]{40}/);
});
