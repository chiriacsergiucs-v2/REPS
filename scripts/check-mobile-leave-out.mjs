#!/usr/bin/env node
// T-201 for the native app (Task 210): exports the iOS bundle with F-106 on and off and reads each source map. With it
// on the meal targets section is bundled (the control, so the check cannot pass on a wrong path); with it off only the
// empty replacement is. Needs no simulator or account. Exit 0 = pass.
// `--on <dir>`: read the feature-on bundle from an export `pnpm mobile:export` already made (CI), instead of a second one.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SECTION = '/src/features/food/MealTargetsSection.tsx';
const EMPTY = '/src/features/food/MealTargetsSection.off.tsx';

// Metro writes an index map (`sections`), each with its own sources.
const sourcesOf = (map) => map.sections?.flatMap((section) => sourcesOf(section.map)) ?? map.sources;

function sourcesIn(out) {
  const folder = join(out, '_expo', 'static', 'js', 'ios');
  return readdirSync(folder)
    .filter((name) => name.endsWith('.map'))
    .flatMap((name) => sourcesOf(JSON.parse(readFileSync(join(folder, name), 'utf8'))));
}

function bundledSources(leaveOut) {
  const out = mkdtempSync(join(tmpdir(), 'reps-export-'));
  try {
    execFileSync(
      'pnpm',
      ['exec', 'expo', 'export', '--platform', 'ios', '--no-bytecode', '--source-maps', '--clear', '--output-dir', out],
      {
        cwd: join(process.cwd(), 'apps', 'mobile'),
        env: { ...process.env, EXPO_NO_TELEMETRY: '1', REPS_LEAVE_OUT: leaveOut },
        stdio: 'inherit',
      },
    );
    return sourcesIn(out);
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

const has = (sources, file) => sources.some((source) => source.endsWith(file));
const onAt = process.argv.indexOf('--on');
const on = onAt === -1 ? bundledSources('') : sourcesIn(process.argv[onAt + 1]);
const off = bundledSources('F-106');
const failures = [
  !has(on, SECTION) && 'F-106 on: the meal targets section is not in the bundle',
  has(off, SECTION) && 'F-106 off: the meal targets section is still in the bundle',
  !has(off, EMPTY) && 'F-106 off: the empty replacement is not in the bundle',
].filter(Boolean);
for (const failure of failures) console.error(`mobile leave-out: ${failure}`);
if (failures.length === 0) console.log('mobile leave-out: F-106 on bundles the section, off leaves it out');
process.exit(failures.length === 0 ? 0 : 1);
