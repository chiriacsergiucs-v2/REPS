// Task 821 and Task 876 (D-729 catch-up): scripts/batch/claim.mjs, the conflict guard of parallel batches. Every run is
// in a throwaway git repository, so the real checkout's claims, lock and git state are never touched.
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, renameSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

const script = resolve('scripts/batch/claim.mjs');
// A git hook sets GIT_DIR and friends, which would point the child at the real repository.
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));

let root = '';
const git = (...args: string[]) => execFileSync('git', args, { cwd: root, env, encoding: 'utf8' });
const write = (path: string, text = 'x\n') => {
  mkdirSync(dirname(join(root, path)), { recursive: true });
  writeFileSync(join(root, path), text);
};
const commit = (message: string) => {
  git('add', '-A');
  git('-c', 'user.email=t@example.test', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', 'commit', '-qm', message);
};
const claim = (...args: string[]) =>
  spawnSync(process.execPath, [script, ...args], { cwd: root, env, encoding: 'utf8' });
const ok = (...args: string[]) => {
  const result = claim(...args);
  expect(result.stderr).toBe('');
  expect(result.status).toBe(0);
  return result.stdout.trim();
};
const lock = () => join(root, '.git/batch-claims/.lock');

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'reps-claim-'));
  git('init', '-q', '-b', 'main');
  write('src/a.ts', 'export const a = 1;\n');
  write('src/b.ts', 'export const b = 2;\n');
  commit('base');
  git('checkout', '-qb', 'work');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('Task 821 claim.mjs overlap refusal', () => {
  test('N: the same file cannot be claimed by two batches', () => {
    ok('claim', 'one', 'src/a.ts');
    const second = claim('claim', 'two', 'src/a.ts');
    expect(second.status).toBe(1);
    expect(second.stderr).toContain('src/a.ts overlaps src/a.ts held by batch one');
  });

  test('N: a folder claim and a file inside it overlap in both directions', () => {
    ok('claim', 'one', 'src/a.ts');
    expect(claim('claim', 'two', '--folder', 'src').status).toBe(1);
    ok('release', 'one');
    ok('claim', 'one', '--folder', 'src');
    expect(claim('claim', 'two', './src/b.ts').stderr).toContain('overlaps src held by batch one');
  });

  test('P: a sibling with the same prefix does not overlap, and release frees the claim', () => {
    ok('claim', 'one', 'src/a.ts');
    ok('claim', 'two', 'src/a.ts.snap');
    ok('release', 'one');
    ok('claim', 'two', 'src/a.ts');
  });

  test('N: a folder without --folder, a hot file and a path outside the repository are refused', () => {
    expect(claim('claim', 'one', 'src').stderr).toContain('src is a folder');
    expect(claim('claim', 'one', 'planning/tasks.json').stderr).toContain('is a hot file');
    expect(claim('claim', 'one', '../x').stderr).toContain('bad path');
    expect(claim('claim', '../x', 'src/a.ts').stderr).toContain('bad batch name');
  });

  test('N: a refused claim takes none of its paths', () => {
    ok('claim', 'one', 'src/a.ts');
    expect(claim('claim', 'two', 'src/b.ts', 'src/a.ts').status).toBe(1);
    ok('claim', 'three', 'src/b.ts');
  });
});

describe('Task 821 claim.mjs migration allocator', () => {
  test('P: a timestamp is above main and never repeats, also after release', () => {
    git('checkout', '-q', 'main');
    write('supabase/migrations/20260301000000_base.sql');
    commit('migration');
    git('checkout', '-q', 'work');
    const first = ok('next-migration', 'one', 'main');
    expect(first).toBe('20260301000100');
    const second = ok('next-migration', 'two', 'main');
    expect(second).toBe('20260301000200');
    ok('release', 'one');
    ok('release', 'two');
    expect(ok('next-migration', 'three', 'main')).toBe('20260301000300');
  });
});

describe('Task 821 claim.mjs check against the merge base', () => {
  test('N: a rename out of a claim is caught', () => {
    ok('claim', 'one', 'src/a.ts');
    renameSync(join(root, 'src/a.ts'), join(root, 'src/moved.ts'));
    git('add', '-A');
    const result = claim('check', 'one', 'main');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('src/moved.ts: outside claims');
  });

  test('N: a rename into a claim from an unclaimed file is caught', () => {
    ok('claim', 'one', 'src/moved.ts');
    renameSync(join(root, 'src/a.ts'), join(root, 'src/moved.ts'));
    git('add', '-A');
    expect(claim('check', 'one', 'main').stderr).toContain('src/a.ts: outside claims');
  });

  test('P: files main gained after the merge base are ignored', () => {
    ok('claim', 'one', 'src/a.ts');
    write('src/a.ts', 'export const a = 3;\n');
    commit('work');
    git('checkout', '-q', 'main');
    write('src/other.ts');
    commit('main moves on');
    git('checkout', '-q', 'work');
    expect(ok('check', 'one', 'main')).toBe('check one: 1 files inside claims');
  });

  test('N: an untracked file and an unallocated migration are reported; an allocated one passes', () => {
    ok('claim', 'one', 'src/a.ts');
    write('src/new.ts');
    write('supabase/migrations/20300101000000_x.sql');
    const bad = claim('check', 'one', 'main');
    expect(bad.stderr).toContain('src/new.ts: outside claims');
    expect(bad.stderr).toContain('migration timestamp not allocated to one');
    rmSync(join(root, 'src/new.ts'));
    rmSync(join(root, 'supabase/migrations'), { recursive: true });
    write(`supabase/migrations/${ok('next-migration', 'one', 'main')}_x.sql`);
    expect(ok('check', 'one', 'main')).toContain('inside claims');
  });

  test('N: an unknown batch fails', () => {
    expect(claim('check', 'nobody', 'main').status).toBe(1);
  });
});

describe('Task 876 claim.mjs lock', () => {
  // Runs `body` in a child that has imported main(); used to look at the lock and the exit handlers after main returns.
  const inChild = (body: string) => {
    const code = `import { main } from ${JSON.stringify(pathToFileURL(script).href)};
      import { mkdirSync } from 'node:fs';
      ${body}`;
    return spawnSync(process.execPath, ['--input-type=module', '-e', code], { cwd: root, env, encoding: 'utf8' });
  };

  test('a finished holder never removes the lock another process took afterwards', () => {
    const result = inChild(`main(['claim', 'one', 'src/a.ts']); mkdirSync(${JSON.stringify(lock())});`);
    expect(result.status).toBe(0);
    expect(existsSync(lock())).toBe(true);
  });

  test('each locked command registers one exit handler and takes it off again', () => {
    const result = inChild(`
      const before = process.listenerCount('exit');
      const once = process.once.bind(process);
      let registered = 0;
      process.once = (event, fn) => { if (event === 'exit') registered += 1; return once(event, fn); };
      main(['claim', 'one', 'src/a.ts']);
      main(['items', 'one', 'x']);
      console.log('result', registered, process.listenerCount('exit') - before);
    `);
    expect(result.stdout).toContain('result 2 0');
  });

  test('a command that fails inside the lock frees it', () => {
    expect(claim('done', 'one', 'missing').status).toBe(1);
    expect(existsSync(lock())).toBe(false);
  });

  test('a lock older than 30 s is reclaimed', () => {
    mkdirSync(lock(), { recursive: true });
    const old = new Date(Date.now() - 60_000);
    utimesSync(lock(), old, old);
    ok('claim', 'one', 'src/a.ts');
    expect(existsSync(lock())).toBe(false);
  });

  test('a fresh lock is waited for, not taken', async () => {
    mkdirSync(lock(), { recursive: true });
    const child = spawn(process.execPath, [script, 'claim', 'one', 'src/a.ts'], { cwd: root, env });
    const exit = new Promise<number | null>((done) => child.on('exit', done));
    await new Promise((r) => setTimeout(r, 700));
    expect(child.exitCode).toBeNull();
    expect(existsSync(lock())).toBe(true);
    rmSync(lock(), { recursive: true });
    expect(await exit).toBe(0);
  });
});

describe('Audit P1-80 next-migration without the base', () => {
  test('exits 1 with a message and hands out no timestamp', () => {
    const result = claim('next-migration', 'one', 'no-such-ref');
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('next-migration: cannot read');
    expect(result.stdout).toBe('');
  });
});
