// The demo seed (Task 699; supabase/demo/seed.sql) on the local stack: both accounts sign in with the password grant,
// the trainer reads the athlete's journal only through the grants (F-003, ADR-009, private.can_read behind row-level
// security) and nothing once both are `not_shared`, and the seed can run again. Runs only with
// `pnpm test:integration` after `supabase start` (CI S3). Synthetic accounts only (FX-01).
import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { beforeAll, describe, expect, test } from 'vitest';
import { call, rows, stackConfigured, type Account } from './stack.ts';

// Public, fake, local-stack only: the password hashed in supabase/demo/seed.sql.
const PASSWORD = 'reps-demo-only';
const RELATIONSHIP = 'd3200000-0000-4000-8000-000000000001';

const seed = () => execFileSync('node', ['scripts/demo/seed.mjs'], { stdio: 'pipe' });

async function signIn(email: string): Promise<Account> {
  const db = createClient(process.env.VITE_BACKEND_URL ?? '', process.env.VITE_BACKEND_PUBLISHABLE_KEY ?? '', {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await db.auth.signInWithPassword({ email, password: PASSWORD });
  if (error || !data.user) throw new Error(`sign-in refused (${error?.code ?? 'no session'})`);
  return { id: data.user.id, email, db };
}
const athlete = () => signIn('atlet@demo.reps.test');
const trainer = () => signIn('antrenor@demo.reps.test');

/** What `reader` sees of the athlete's journal. */
async function journal(reader: Account, athleteId: string) {
  const count = async (table: string) => (await rows(reader, table, 'id', { client_id: athleteId })).length;
  return {
    food: await count('food_entries'),
    sessions: await count('strength_sessions'),
    sets: await count('strength_sets'),
  };
}
// Five days of three foods and one energy-only entry; four sessions of three exercises with two sets each.
const SEEDED = { food: 20, sessions: 4, sets: 24 };
const NOTHING = { food: 0, sessions: 0, sets: 0 };

beforeAll(() => {
  expect(stackConfigured(), 'VITE_BACKEND_URL and VITE_BACKEND_PUBLISHABLE_KEY from supabase status').toBe(true);
  seed();
}, 60_000);

describe('Task 699 demo seed', () => {
  test('the athlete signs in and reads the journal; the trainer reads it through the shared grants', async () => {
    const [a, t] = [await athlete(), await trainer()];
    expect(await journal(a, a.id)).toEqual(SEEDED);
    expect(await journal(t, a.id)).toEqual(SEEDED);
  });

  test('after both grants are not_shared the trainer reads nothing and the athlete still reads all', async () => {
    const [a, t] = [await athlete(), await trainer()];
    for (const category of ['workouts', 'nutrition']) {
      const changed = await call(a, 'consent_change_grant', {
        p_operation_id: randomUUID(),
        p_relationship_id: RELATIONSHIP,
        p_category: category,
        p_state: 'not_shared',
        p_base_version: 1,
      });
      expect(changed.ok, category).toBe(true);
    }
    expect(await journal(t, a.id)).toEqual(NOTHING);
    expect(await journal(a, a.id)).toEqual(SEEDED);
  });

  test('the seed runs again over its own data and gives the same journal and grants', async () => {
    seed();
    seed();
    const [a, t] = [await athlete(), await trainer()];
    expect(await journal(a, a.id)).toEqual(SEEDED);
    expect(await journal(t, a.id)).toEqual(SEEDED);
  }, 60_000);
});
