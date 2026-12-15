// Serves the plan dashboard's published dataset to jsdom: build-data.mjs writes it from this checkout into a temporary
// folder and fetch answers from there, so no request leaves the test.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { vi } from 'vitest';

export function buildDataset(): string {
  const dir = mkdtempSync(join(tmpdir(), 'ritm-dashboard-data-'));
  execFileSync('node', ['docs/research/dashboard/build-data.mjs', dir], { encoding: 'utf8', stdio: 'pipe' });
  return dir;
}

/** `failing` names files whose request fails, `pending` files that never answer. */
export function serveDataset(
  dir: string,
  { failing = [], pending = [] }: { failing?: string[]; pending?: string[] } = {},
): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const file = String(input).split('/').at(-1) ?? '';
      if (pending.includes(file)) return new Promise(() => undefined);
      if (failing.includes(file)) return { ok: false, status: 503, json: async () => ({}) };
      const body = readFileSync(join(dir, file), 'utf8');
      return { ok: true, status: 200, json: async () => JSON.parse(body) as unknown };
    }),
  );
}

/** jsdom has no matchMedia; the app follows the system theme through it. */
export function stubMatchMedia(): void {
  window.matchMedia ??= ((query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  })) as unknown as typeof window.matchMedia;
}
