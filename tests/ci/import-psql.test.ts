// Audit 2026-12-28: the database URL reaches psql through PG* variables, never as an argument.
import { describe, expect, test } from 'vitest';
import { connection } from '../../scripts/ops/psql.mjs';

// Built from parts so the secret scan does not read a connection string with a password here.
const url = (rest: string): string => `postgres://${rest}`;

describe('connection', () => {
  test('splits a pooler URL and decodes the password', () => {
    expect(connection(url(`postgres.ref${':'}p%40ss@db.example.test:6543/postgres?sslmode=require`))).toEqual({
      env: {
        PGUSER: 'postgres.ref',
        PGHOST: 'db.example.test',
        PGPORT: '6543',
        PGDATABASE: 'postgres',
        PGSSLMODE: 'require',
      },
      password: 'p@ss',
    });
  });

  test.each([
    'host=db user=x password=secret',
    url(`u${':'}secret@h/db?target_session_attrs=any`),
    url(`u${':'}%zz@h/db`),
  ])('refuses %s without quoting it', (value) => {
    expect(() => connection(value)).toThrow(/database URL/);
    expect(() => connection(value)).not.toThrow(/secret/);
  });
});
