// Task 699: `supabase/demo/seed.sql` on the local stack. After the seed the athlete signs in with the password grant; the
// trainer reads the athlete's food and sessions only through the grant (private.can_read, F-003, ADR-009) and nothing
// once both grants are `not_shared`; the seed is repeatable. Runs only with `pnpm test:integration` (CI S3). The demo
// password is the public fake one the seed itself states.
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, test } from 'vitest';
import { call, rows, stackConfigured, type Account } from './stack.ts';

const RELATIONSHIP = 'd3200000-0000-4000-8000-000000000001';
const seed = () => execFileSync(process.execPath, ['scripts/demo/seed.mjs'], { stdio: 'pipe' });

async function signIn(email: string): Promise<Account> {
  const db = createClient(process.env.VITE_BACKEND_URL ?? '', process.env.VITE_BACKEND_PUBLISHABLE_KEY ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.signInWithPassword({ email, password: 'reps-demo-only' });
  if (error || !data.user) throw new Error(`sign-in refused (${error?.code ?? 'no session'})`);
  return { id: data.user.id, email, db };
}

/** The athlete's journal rows the account may read from the tables (row-level security decides). */
async function journal(reader: Account, athleteId: string) {
  const own = { client_id: athleteId };
  const food = await rows<{ journal_date: string }>(reader, 'food_entries', 'journal_date', own);
  const sessions = await rows<{ id: string }>(reader, 'strength_sessions', 'id', own);
  const sets = await rows<{ id: string }>(reader, 'strength_sets', 'id', own);
  return { food, sessions, sets };
}
const counts = (j: Awaited<ReturnType<typeof journal>>) => [j.food.length, j.sessions.length, j.sets.length];

async function clientReads(trainer: Account, athleteId: string, date: string) {
  const day = await trainer.db.rpc('food_get_client_day', { p_client_id: athleteId, p_date: date });
  const sessions = await trainer.db.rpc('strength_list_client_sessions', {
    p_client_id: athleteId,
    p_from: null,
    p_to: null,
  });
  expect([day.error, sessions.error]).toEqual([null, null]);
  return { day: day.data as unknown[], sessions: sessions.data as unknown[] };
}

describe('Task 699 demo seed on the local stack', () => {
  beforeAll(() => {
    expect(stackConfigured(), 'stack settings from supabase status').toBe(true);
    seed();
    seed(); // repeatable: the second run must not fail (execFileSync throws on a non-zero exit)
  }, 60_000);

  test('the athlete signs in by password, the trainer reads through the grant and nothing after it is withdrawn', async () => {
    const athlete = await signIn('atlet@demo.reps.test');
    const trainer = await signIn('antrenor@demo.reps.test');

    const own = await journal(athlete, athlete.id);
    expect(counts(own)).toEqual([20, 4, 24]); // 5 days × 4 entries, 4 sessions × 6 sets; not doubled by the re-run
    const date =
      own.food
        .map((f) => f.journal_date)
        .sort()
        .at(-1) ?? '';

    expect(counts(await journal(trainer, athlete.id))).toEqual([20, 4, 24]);
    const granted = await clientReads(trainer, athlete.id, date);
    expect([granted.day.length, granted.sessions.length]).toEqual([4, 4]);

    for (const category of ['workouts', 'nutrition']) {
      const changed = await call(athlete, 'consent_change_grant', {
        p_operation_id: randomUUID(),
        p_relationship_id: RELATIONSHIP,
        p_category: category,
        p_state: 'not_shared',
        p_base_version: 1,
      });
      expect(changed.ok, category).toBe(true);
    }

    expect(counts(await journal(trainer, athlete.id))).toEqual([0, 0, 0]);
    expect(await clientReads(trainer, athlete.id, date)).toEqual({ day: [], sessions: [] });
    expect(counts(await journal(athlete, athlete.id))).toEqual([20, 4, 24]);
  });
});
