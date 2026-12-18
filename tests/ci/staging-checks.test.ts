// WP-080 staging checks (FM-12, D-715, QG-12): settings fail closed by name, a paused or unreachable project is
// reported as such, and T-205 passes vacuously with its reason while no production project exists.
import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  classifyHealth,
  compareSurface,
  listedFunctions,
  parseHosted,
  settingProblems,
  t205,
} from '../../scripts/staging-checks.mjs';

const full = {
  VITE_BACKEND_URL: 'https://staging.example.test',
  VITE_BACKEND_PUBLISHABLE_KEY: 'public-key-value',
  REPS_DB_URL: 'postgresql://user:pass@db.example.test:5432/postgres',
};

describe('WP-080 settings fail closed', () => {
  test('P: every setting present passes for build and migrate', () => {
    expect(settingProblems(full, 'build')).toEqual([]);
    expect(settingProblems(full, 'migrate')).toEqual([]);
  });
  test('N: a missing environment (no settings) names every missing setting', () => {
    expect(settingProblems({}, 'build')).toHaveLength(2);
    expect(settingProblems({}, 'migrate')).toEqual([
      'variable VITE_BACKEND_URL is not set in this GitHub environment',
      'secret REPS_DB_URL is not set in this GitHub environment',
    ]);
  });
  test('N: a non-https backend URL is refused', () => {
    expect(settingProblems({ ...full, VITE_BACKEND_URL: 'http://staging.example.test' }, 'build')).toHaveLength(1);
  });
  test('N: no problem message contains a setting value (QG-12)', () => {
    const messages = [
      ...settingProblems({ ...full, VITE_BACKEND_URL: 'http://leak.example.test' }, 'build'),
      ...settingProblems({ ...full, REPS_DB_URL: '' }, 'migrate'),
    ].join('\n');
    expect(messages).not.toContain('leak.example.test');
    expect(messages).not.toContain('pass@');
  });
  test('N: an unknown step is refused', () => {
    expect(settingProblems(full, 'deploy-everything')).toHaveLength(1);
  });
});

describe('WP-080 health before S6 (FM-12)', () => {
  test('P: an HTTP answer below 500 means the project answers', () => {
    expect(classifyHealth({ status: 200 }).ok).toBe(true);
    expect(classifyHealth({ status: 401 }).ok).toBe(true);
  });
  test('N: a network error or a 5xx answer is "staging paused or unreachable"', () => {
    expect(classifyHealth({ error: 'network error' })).toMatchObject({ ok: false });
    expect(classifyHealth({ status: 503 }).message).toMatch(/^staging paused or unreachable/);
  });
});

describe('T-205 vacuous pass until production exists (D-715)', () => {
  test('P: no production level is a vacuous pass with the recorded reason', () => {
    expect(t205('')).toMatchObject({ pass: true });
    expect(t205('').message).toContain('D-715');
  });
  test('N: a production level is not silently passed', () => {
    expect(t205('20261209000100').pass).toBe(false);
  });
});

describe('T-200 hosted API surface (G-102)', () => {
  const listed = listedFunctions(readFileSync('supabase/tests/api_surface.sql', 'utf8'));
  const row = (kind: string, name: string, anon = false, authenticated = true) => ({ kind, name, anon, authenticated });
  const hosted = [
    ...listed.map((sig) => row('function', sig)),
    row('r', 'food_entries'),
    row('r', 'platform_operations', false, false),
  ];

  test('P: the list is read from api_surface.sql', () => {
    expect(listed.length).toBeGreaterThan(30);
    expect(listed).toContain('food_save_entry(uuid,jsonb)');
  });
  test('P: a host equal to the list passes and names the readable relations', () => {
    expect(compareSurface(listed, hosted)).toEqual({ problems: [], readable: ['food_entries'] });
  });
  test('N: an unlisted runnable function, a missing one and an anonymous grant are each reported', () => {
    const drifted = [...hosted.slice(1), row('function', 'debug_dump()'), row('v', 'food_day_totals', true)];
    expect(compareSurface(listed, drifted).problems).toEqual([
      `listed function not runnable on the host: ${listed[0]}`,
      'unlisted function runnable on the host: debug_dump()',
      'anonymous role can read food_day_totals',
    ]);
  });
  test('P: psql rows parse into flags', () => {
    expect(parseHosted('function|f(uuid)|f|t\nr|t1|f|f\n')).toEqual([
      row('function', 'f(uuid)'),
      row('r', 't1', false, false),
    ]);
  });
});

const HELPER_READS: Record<string, string[]> = {
  strength_sessions: ['list', 'get'],
  strength_sets: ['get'],
  food_entries: ['food'],
  coaching_session_comments: ['comments'],
};

describe('T-200 data-path classification (G-102)', () => {
  const paths = JSON.parse(readFileSync('supabase/tests/data_paths.json', 'utf8')) as {
    journal: Record<string, string>;
    other: string[];
  };
  test('P: every journal relation is read in a T-010 assertion of the test it names', () => {
    for (const [relation, file] of Object.entries(paths.journal)) {
      const t010 = readFileSync(`supabase/tests/${file}`, 'utf8')
        .split(/\n(?=select )/)
        .filter((stmt) => stmt.includes("'T-010"));
      const direct = t010.some((stmt) => new RegExp(`public\\.${relation}\\b`).test(stmt));
      // The fixture's trainer-read helpers: tap.list and tap.get read sessions and sets, tap.food the food entries,
      // tap.comments the comments (row-level security decides every row, the functions run as the caller).
      const helpers = HELPER_READS[relation] ?? [];
      const viaHelper = t010.some((stmt) => helpers.some((h) => stmt.includes(`tap.${h}(`)));
      expect(direct || viaHelper, `${relation} in a T-010 statement of ${file}`).toBe(true);
    }
  });
  test('N: a readable relation missing from the list is reported', () => {
    const hosted = [
      { kind: 'r', name: 'food_entries', anon: false, authenticated: true },
      { kind: 'v', name: 'new_journal_view', anon: false, authenticated: true },
    ];
    expect(compareSurface([], hosted, paths).problems).toEqual([
      'readable relation not classified in supabase/tests/data_paths.json: new_journal_view',
    ]);
  });
  test('P: no relation is both journal and other', () => {
    expect(paths.other.filter((r) => r in paths.journal)).toEqual([]);
  });
});
