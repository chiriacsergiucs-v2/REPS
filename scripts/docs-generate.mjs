#!/usr/bin/env node
// Regenerates every tracked derived documentation file in one pass (D-724): the scope manifest (FLOW 10) and the
// dashboard (FLOW 08). The integrated baseline draft is not tracked (D-725); build it with `pnpm docs:integrated`. Run it once after the last documentation edit, then
// `pnpm docs:check`; never hand-edit the outputs. Order: scope first, then the dashboard.
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const GENERATORS = ['scripts/build-scope.mjs', 'scripts/build-dashboard.mjs'];

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  for (const script of GENERATORS) execFileSync(process.execPath, [script], { stdio: 'inherit' });
}
