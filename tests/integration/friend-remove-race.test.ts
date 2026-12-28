// Run 2026-12-27: both friends removing the same friendship at once. The pair lock orders them: one answers ok, the other
// `not_found`, and neither deadlocks. Runs only with `pnpm test:integration` (CI S3). Synthetic accounts only.
import { randomUUID } from 'node:crypto';
import { beforeAll, expect, test } from 'vitest';
import { call, giveConsent, newAccount, rows, stackConfigured, type Account } from './stack.ts';

let a: Account;
let b: Account;

beforeAll(async () => {
  expect(stackConfigured()).toBe(true);
  [a, b] = await Promise.all([newAccount('race-a'), newAccount('race-b')]);
  await Promise.all([giveConsent(a), giveConsent(b)]);
});

const friendship = async (): Promise<string> => {
  const code = await call(a, 'social_get_friend_code', { p_operation_id: randomUUID() });
  if (!code.ok) throw new Error(code.error.kind);
  const asked = await call(b, 'social_request_friend', {
    p_operation_id: randomUUID(),
    p_code: code.value.code,
    p_share_name: false,
  });
  if (!asked.ok) throw new Error(asked.error.kind);
  const mine = await rows<{ friendship_id: string }>(a, 'social_friendships', 'friendship_id', {});
  const id = mine[0]?.friendship_id;
  if (!id) throw new Error('no friendship');
  const accepted = await call(a, 'social_accept_friend', {
    p_operation_id: randomUUID(),
    p_friendship_id: id,
    p_share_name: false,
  });
  if (!accepted.ok) throw new Error(accepted.error.kind);
  return id;
};

test('one removal wins, the other finds nothing, and neither deadlocks', async () => {
  for (let round = 0; round < 5; round += 1) {
    const id = await friendship();
    const answers = await Promise.all(
      [a, b].map((who) => call(who, 'social_remove_friend', { p_operation_id: randomUUID(), p_friendship_id: id })),
    );
    expect(answers.map((answer) => (answer.ok ? 'ok' : answer.error.kind)).sort()).toEqual(['not_found', 'ok']);
  }
});
