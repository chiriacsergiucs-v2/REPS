// Audit P3-05 (T-203): check-migrations.sh immutable refuses an added migration that sorts before the base's highest.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';

const script = resolve('supabase/scripts/check-migrations.sh');
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
let root = '';
const git = (...args: string[]) => execFileSync('git', args, { cwd: root, env, encoding: 'utf8' }).trim();
const commit = (name: string) => {
  writeFileSync(join(root, 'supabase/migrations', name), 'select 1;\n');
  git('add', '-A');
  git('-c', 'user.email=t@example.test', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', 'commit', '-qm', name);
};
const check = (base: string) => spawnSync('bash', [script, 'immutable', base], { cwd: root, env, encoding: 'utf8' });

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'reps-migrations-'));
  mkdirSync(join(root, 'supabase/migrations'), { recursive: true });
  git('init', '-q', '-b', 'main');
  commit('20260102000000_base.sql');
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('P3-05 added migration order', () => {
  test('one sorting after the highest on the base passes', () => {
    const base = git('rev-parse', 'HEAD');
    commit('20260103000000_later.sql');
    expect(check(base).status).toBe(0);
  });

  test('one sorting before it fails and is named', () => {
    const base = git('rev-parse', 'HEAD');
    commit('20260101000000_early.sql');
    const result = check(base);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('20260101000000_early.sql');
  });
});
