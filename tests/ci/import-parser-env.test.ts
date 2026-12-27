// Audit fc4 B6 (SEC-6): the programs that parse downloaded files run without the database URL.
import { execFileSync } from 'node:child_process';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { parserEnv } from '../../scripts/ops/import-food-catalog.mjs';
import { run as runL12 } from '../../scripts/ops/import-l12-recipes.mjs';
import { run as runUsda } from '../../scripts/ops/import-usda-foods.mjs';

vi.mock('node:child_process', () => ({
  execFileSync: vi.fn(() => {
    throw new Error('parser stub');
  }),
}));

const DB_URL = 'postgresql://example.test/db';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.mocked(execFileSync).mockClear();
});

const childEnv = () => (vi.mocked(execFileSync).mock.calls[0]?.[2] as { env: NodeJS.ProcessEnv }).env;

describe('parsers of downloaded files', () => {
  test('parserEnv drops only REPS_DB_URL and leaves this process untouched', () => {
    vi.stubEnv('REPS_DB_URL', DB_URL);
    const env = parserEnv();
    expect('REPS_DB_URL' in env).toBe(false);
    expect(env.PATH).toBe(process.env.PATH);
    expect(process.env.REPS_DB_URL).toBe(DB_URL);
  });

  test('pdftotext (L-12) does not get it', async () => {
    vi.stubEnv('REPS_DB_URL', DB_URL);
    await expect(runL12({ file: 'x.pdf', dryRun: true, databaseUrl: '' })).rejects.toThrow('parser stub');
    expect(vi.mocked(execFileSync).mock.calls[0]?.[0]).toBe('pdftotext');
    expect('REPS_DB_URL' in childEnv()).toBe(false);
  });

  test('unzip (USDA) does not get it', async () => {
    vi.stubEnv('REPS_DB_URL', DB_URL);
    await expect(runUsda({ foundation: 'f.zip', srLegacy: 's.zip', dryRun: true, databaseUrl: '' })).rejects.toThrow(
      'parser stub',
    );
    expect(vi.mocked(execFileSync).mock.calls[0]?.[0]).toBe('unzip');
    expect('REPS_DB_URL' in childEnv()).toBe(false);
  });
});
