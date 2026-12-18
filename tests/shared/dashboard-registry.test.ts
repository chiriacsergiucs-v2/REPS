// The web widget registry and the server registry agree (Task 757; F-098, ADR-033, C-PL-06, C-ID-14): every type in
// `apps/web/src/app/dashboard/specs.ts` has one row in `private.dashboard_widget_types`, seeded by the migrations, with
// the same surface, sizes, removable, singleton and config keys, and the server has no type the app lacks. Without a
// row the server answers `unknown_type`; with a different row a layout the app accepts would be refused.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { WIDGET_SPECS } from '../../apps/web/src/app/dashboard/specs.ts';
import { TRAINER_SPECS } from '../../apps/web/src/app/dashboard/specs-trainer.ts';
import { MORE_SPECS } from '../../apps/web/src/app/dashboard/specs-more.ts';

type Row = {
  type: string;
  surface: string;
  sizes: string[];
  removable: boolean;
  singleton: boolean;
  configKeys: string[];
};

const DIR = join(import.meta.dirname, '../../supabase/migrations');
const INSERT =
  /insert into private\.dashboard_widget_types\s*\(type, surface, sizes, removable, singleton, config_keys\)\s*values\s*([\s\S]*?);/g;
const ROW =
  /\(\s*'([a-z0-9_]+)',\s*'(client_home|trainer_home)',\s*array\[([^\]]*)\],\s*(true|false),\s*(true|false),\s*('\{\}'|array\[[^\]]*\])\s*\)/g;

function list(text: string): string[] {
  return [...text.matchAll(/'([^']*)'/g)].map((m) => m[1] as string);
}

function serverRows(): Row[] {
  const rows: Row[] = [];
  for (const file of readdirSync(DIR)
    .filter((name) => name.endsWith('.sql'))
    .sort()) {
    const sql = readFileSync(join(DIR, file), 'utf8');
    expect(sql, `${file} deletes or updates registry rows; extend this test first`).not.toMatch(
      /(delete from|update)\s+private\.dashboard_widget_types/,
    );
    for (const insert of sql.matchAll(INSERT)) {
      const body = insert[1] as string;
      const found = [...body.matchAll(ROW)];
      expect(found.length, `${file}: every registry row is in the checked form`).toBe(body.split('),').length);
      for (const m of found) {
        rows.push({
          type: m[1] as string,
          surface: m[2] as string,
          sizes: list(m[3] as string),
          removable: m[4] === 'true',
          singleton: m[5] === 'true',
          configKeys: m[6] === "'{}'" ? [] : list(m[6] as string),
        });
      }
    }
  }
  return rows;
}

describe('Task 757 the app and server widget registries agree', () => {
  const server = serverRows();

  test('each server type is seeded once', () => {
    const types = server.map((row) => row.type);
    expect(new Set(types).size).toBe(types.length);
  });

  test('each app type has the same server row, and the server has no other type', () => {
    const app: Row[] = [...WIDGET_SPECS, ...MORE_SPECS, ...TRAINER_SPECS].map((spec) => ({
      type: spec.type,
      surface: spec.surface,
      sizes: [...spec.sizes],
      removable: spec.removable,
      singleton: spec.singleton,
      configKeys: [...(spec.configKeys ?? [])],
    }));
    const byType = (a: Row, b: Row) => a.type.localeCompare(b.type);
    expect([...server].sort(byType)).toEqual([...app].sort(byType));
  });
});
