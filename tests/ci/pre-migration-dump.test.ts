// Task 64 (WP-087, OA-07): scripts/ops/pre-migration-dump.sh. Its refusals come before any database tool runs. The
// dump path is proven with stand-ins for pg_dump, pg_restore and psql on PATH (no PostgreSQL in the unit run): it prints
// one row with the file name and SHA-256 and leaves a mode 600 archive; a client older than the server stops it.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';

const SCRIPT = resolve('scripts/ops/pre-migration-dump.sh');
const SHA = 'a'.repeat(40);
const SOURCE = 'postgres://dump-user@source.example.test/db';
const root = mkdtempSync(join(tmpdir(), 'reps-dump-'));
const bin = join(root, 'bin');
let out = '';
let n = 0;

const tool = (name: string, body: string) => {
  writeFileSync(join(bin, name), `#!/bin/sh\n${body}\n`);
  chmodSync(join(bin, name), 0o755);
};
const run = (args: string[], env: Record<string, string | undefined> = {}) => {
  const merged: Record<string, string | undefined> = {
    ...process.env,
    PATH: `${bin}:${process.env.PATH ?? ''}`,
    REPS_DUMP_DB_URL: SOURCE,
    REPS_RESTORE_CHECK_DB_URL: undefined,
    ...env,
  };
  const defined = Object.entries(merged).filter((e): e is [string, string] => e[1] !== undefined);
  return spawnSync('bash', [SCRIPT, ...args], { env: Object.fromEntries(defined), encoding: 'utf8' });
};
const freshOut = () => {
  n += 1;
  const dir = join(root, `out${n}`);
  mkdirSync(dir);
  return dir;
};

beforeAll(() => {
  mkdirSync(bin);
  // The server is major 17 (psql answers the version number), the client is major 17, a custom archive is one line.
  tool('psql', 'case "$*" in *server_version_num*) echo 170002;; *) echo 12;; esac');
  tool(
    'pg_dump',
    'if [ "$1" = "--version" ]; then echo "pg_dump (PostgreSQL) 17.2"; exit 0; fi\nfor a in "$@"; do case "$a" in --file=*) f=${a#--file=};; esac; done\necho archive > "$f"',
  );
  tool('pg_restore', 'exit 0');
  out = freshOut();
});
afterAll(() => rmSync(root, { recursive: true, force: true }));

describe('Task 64 pre-migration-dump.sh refusals', () => {
  test('a missing connection string is refused and nothing is written', () => {
    const r = run(['staging', SHA, out], { REPS_DUMP_DB_URL: undefined });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('REPS_DUMP_DB_URL is not set');
    expect(readdirSync(out)).toEqual([]);
  });

  test('a short sha is refused', () => {
    const r = run(['staging', SHA.slice(0, 7), out]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('full 40-hex commit id');
  });

  test('an output directory inside a git checkout is refused', () => {
    const checkout = freshOut();
    expect(spawnSync('git', ['init', '-q'], { cwd: checkout }).status).toBe(0);
    const r = run(['staging', SHA, checkout]);
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('inside a git checkout');
    expect(readdirSync(checkout).filter((f) => f.endsWith('.dump'))).toEqual([]);
  });

  test('a restore-check URL equal to the source is refused', () => {
    const r = run(['staging', SHA, out], { REPS_RESTORE_CHECK_DB_URL: SOURCE });
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('restore-check database must not be the source');
  });

  test('an unknown environment and a wrong argument count are refused', () => {
    expect(run(['qa', SHA, out]).stderr).toContain('environment must be staging, production or local-rehearsal');
    expect(run(['staging', SHA]).status).toBe(2);
  });

  test('the connection string is never printed', () => {
    const r = run(['staging', SHA.slice(0, 7), out]);
    expect(r.stdout + r.stderr).not.toContain('source.example.test');
  });
});

describe('Task 64 pre-migration-dump.sh dump', () => {
  test('prints one row with the file name and SHA-256 and leaves a mode 600 archive', () => {
    const dir = freshOut();
    const r = run(['local-rehearsal', SHA, dir]);
    expect(r.status).toBe(0);
    const files = readdirSync(dir);
    expect(files).toHaveLength(1);
    const [file = ''] = files;
    expect(file).toMatch(new RegExp(`^reps-local-rehearsal-${SHA}-\\d{8}T\\d{6}Z\\.dump$`));
    expect(statSync(join(dir, file)).mode & 0o777).toBe(0o600);
    const rows = r.stdout
      .trim()
      .split('\n')
      .filter((l) => l.startsWith('| ') && !l.startsWith('| Release sha'));
    expect(rows).toHaveLength(1);
    const cells = (rows[0] ?? '').split('|').map((c) => c.trim());
    expect(cells[1]).toBe(SHA);
    expect(cells[2]).toBe('local-rehearsal');
    expect(cells[3]).toBe(file);
    expect(cells[4]).toBe(
      createHash('sha256')
        .update(readFileSync(join(dir, file)))
        .digest('hex'),
    );
    expect(r.stdout + r.stderr).not.toContain('source.example.test');
  });

  test('a client older than the server stops it and leaves no archive', () => {
    tool('psql', 'echo 180001');
    const dir = freshOut();
    const r = run(['staging', SHA, dir]);
    tool('psql', 'case "$*" in *server_version_num*) echo 170002;; *) echo 12;; esac');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('pg_dump 17 cannot dump a server of major version 18');
    expect(readdirSync(dir)).toEqual([]);
  });

  test('A8-14 the password never reaches an argument: it travels in a private PGPASSFILE', () => {
    const dir = freshOut();
    const log = join(root, `argv${n}.log`);
    tool('psql', `echo "$*" >> ${log}\ncase "$*" in *server_version_num*) echo 170002;; *) echo 12;; esac`);
    tool(
      'pg_dump',
      `if [ "$1" = "--version" ]; then echo "pg_dump (PostgreSQL) 17.2"; exit 0; fi\necho "$*" >> ${log}\ncat "$PGPASSFILE" >> ${log}.pass\nfor a in "$@"; do case "$a" in --file=*) f=${'${a#--file=}'};; esac; done\necho archive > "$f"`,
    );
    const r = run(['local-rehearsal', SHA, dir], {
      REPS_DUMP_DB_URL: 'postgres://dump-user:s3cr%3At@source.example.test:6543/db',
    });
    expect(r.status).toBe(0);
    expect(readFileSync(log, 'utf8')).not.toContain('s3cr');
    expect(readFileSync(`${log}.pass`, 'utf8').trim()).toBe('source.example.test:6543:db:dump-user:s3cr\\:t');
  });
});
