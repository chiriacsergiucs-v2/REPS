// T-182 DOM half (TH-001, TH-022, TH-023, FX-07; WP-071): user text with HTML and script payloads renders as text in
// every free-text field the V1 screens show: the food name (SCR-011 and the trainer's SCR-045), the exercise name
// (SCR-022 and the trainer's SCR-044), an exercise reminder (SCR-021), the trainer's private client label (SCR-030,
// SCR-042) and pinned preparation note (SCR-042), the trainer display name on an invitation (SCR-032), a trainer note
// typed on SCR-044 and shown on the client's SCR-022, a client comment, and an exercise label read from an imported CSV
// file (SCR-052). For each: the payload is in the page as literal text, no
// element it names exists, and nothing it would run has run. The lint half is tests/security/raw-html-lint.test.ts.
import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { addSet, newDraft } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import {
  clientRoute,
  renderTrainer,
  resetCoaching,
  sessionOn,
  trainerWorld,
  type Trainer,
} from '../find-it/coaching/coaching-render.tsx';
import { fakeCoaching, note } from '../find-it/fakes/coaching.ts';
import { connection, fakeConsent, invitation, TOKEN } from '../find-it/fakes/consent.ts';
import { fakeFood } from '../find-it/fakes/food.ts';
import { fakeStrength } from '../find-it/fakes/strength.ts';
import { fakeTransfer } from '../find-it/fakes/transfer.ts';
import { CLIENT, renderApp } from '../find-it/setup.tsx';
import { renderStrength, resetStrength } from '../find-it/strength/strength-render.tsx';
import {
  chooseFile,
  chooseFormat,
  continueButton,
  csvFile,
  mapColumns,
  renderTransfer,
  resetTransfer,
} from '../find-it/transfer/transfer-render.tsx';
import '../find-it/modules/all.ts';
import '../find-it/modules/strength.ts';
import '../find-it/modules/transfer.ts';
import '../find-it/modules/coaching.ts';

// No quote, comma or semicolon, so the same payload is also one CSV cell.
const PAYLOAD = '<img src=x onerror=alert(1)><script>alert(2)</script>';
// A second shape: an event handler on a harmless element and a javascript: link.
const PAYLOAD_2 = '<a href=javascript:alert(3)>x</a><svg onload=alert(4)>';

let alert: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  alert = vi.spyOn(window, 'alert').mockImplementation(() => undefined);
});

afterEach(async () => {
  vi.restoreAllMocks();
  await resetStrength();
  await resetCoaching();
  await resetTransfer();
});

/** The payload is literal page text, and nothing it names exists or ran. */
async function expectText(payload: string): Promise<void> {
  await waitFor(() => expect(document.body.textContent).toContain(payload));
  // The decorative screen paintings are the only images: bundled from packages/tokens/art, never from page text.
  expect(
    [...document.body.querySelectorAll('img, script, iframe, object, embed')].filter(
      (el) => !el.matches('img.hero__image[src*="packages/tokens/art/"]'),
    ),
  ).toHaveLength(0);
  expect(
    [...document.body.querySelectorAll('a')].filter((a) => /^javascript:/i.test(a.getAttribute('href') ?? '')),
  ).toHaveLength(0);
  expect(
    [...document.body.querySelectorAll('*')].filter((el) => el.hasAttribute('onerror') || el.hasAttribute('onload')),
  ).toHaveLength(0);
  expect(alert).not.toHaveBeenCalled();
}

describe.each([PAYLOAD, PAYLOAD_2])('T-182 payload %s', (payload) => {
  test('T-182 a food name on the client day (SCR-011)', async () => {
    const food = fakeFood();
    food.seed({ journalDate: '2026-12-08', energyValue: '90', foodName: payload });
    renderApp({ route: '/mancare/2026-12-08', account: CLIENT, data: { food } });
    await expectText(payload);
  });

  test('T-182 an exercise name on the client session (SCR-022) and the workouts list (SCR-020)', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise(payload);
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }],
    });
    renderStrength({ route: `/antrenamente/sesiune/${session.id}`, strength });
    await expectText(payload);
    await resetStrength();
    renderStrength({ route: '/antrenamente', strength });
    await expectText(payload);
  });

  test('T-182 an exercise reminder on the active workout (SCR-021)', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Împins cu bara');
    strength.reminderList = [{ exerciseId: row.id, body: payload, revision: 1, deletedAt: null }];
    const draft = newDraft({
      accountId: CLIENT.id,
      sessionId: 'eeeeeeee-0000-4000-8000-0000000002a1' as Uuid,
      now: '2026-12-08T08:00:00.000Z' as Instant,
      zone: 'Europe/Bucharest' as IanaZone,
    });
    strength.draft = addSet(draft, {
      id: 'eeeeeeee-0000-4000-8000-0000000002b1' as Uuid,
      exerciseId: row.id,
      exerciseName: row.name,
      loadValue: '60' as Decimal,
      loadUnit: 'kg',
      reps: 5,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    });
    renderStrength({ route: '/antrenamente/activ', strength });
    await expectText(payload);
  });

  test('T-182 a pinned preparation note on the client page (SCR-042)', async () => {
    const world = trainerWorld();
    world.coaching.prep.set(world.pair.relationshipId, {
      relationshipId: world.pair.relationshipId as Uuid,
      body: payload,
      updatedAt: '2026-12-07T10:00:00.000Z' as Instant,
      revision: 1,
      hidden: false,
    });
    renderTrainer(world, { route: clientRoute(world) });
    await expectText(payload);
  });

  test('T-182 the private client label on the trainer list (SCR-030) and the client page (SCR-042)', async () => {
    const world = trainerWorld();
    world.pair.clientLabel = payload;
    renderTrainer(world, { route: '/conexiuni' });
    await expectText(payload);
    await resetCoaching();
    renderTrainer(world, { route: clientRoute(world) });
    await expectText(payload);
  });

  test('T-182 exercise and food names on the trainer reads (SCR-044, SCR-045)', async () => {
    const world: Trainer = trainerWorld();
    const read = sessionOn(world, '2026-12-08');
    read.sets = read.sets.map((s) => ({ ...s, exerciseName: payload }));
    for (const entry of world.reads.entries) entry.foodName = payload;
    renderTrainer(world, { route: `${clientRoute(world)}/sesiune/${read.id}` });
    await expectText(payload);
    await resetCoaching();
    renderTrainer(world, { route: `${clientRoute(world)}/mancare/2026-12-08` });
    await expectText(payload);
  });

  test('T-182 a trainer note typed on SCR-044 shows as text', async () => {
    const world = trainerWorld();
    const read = sessionOn(world, '2026-12-08');
    const { user } = renderTrainer(world, { route: `${clientRoute(world)}/sesiune/${read.id}` });
    const box = await screen.findByLabelText(t('note.label'));
    await user.click(box);
    await user.paste(payload);
    await user.click(screen.getByRole('button', { name: t('note.publish') }));
    await waitFor(() => expect(world.coaching.notes.map((n) => n.body)).toEqual([payload]));
    await expectText(payload);
  });

  test("T-182 a trainer note and the client's comment on the client session (SCR-022)", async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu haltera');
    const session = strength.seedSession({
      date: '2026-12-08',
      sets: [{ exercise: row, load: '30', unit: 'kg', reps: 10 }],
    });
    const consent = fakeConsent({ me: CLIENT.id });
    consent.connections.push(connection(CLIENT.id));
    const coaching = fakeCoaching({ me: CLIENT.id, role: 'client', readable: () => true });
    coaching.notes.push(note({ sessionId: session.id, body: payload, authorName: payload }));
    const { user } = renderStrength({
      route: `/antrenamente/sesiune/${session.id}`,
      strength,
      data: { consent, coaching },
    });
    await expectText(payload);
    await user.click(await screen.findByRole('button', { name: t('comment.add') }));
    await user.click(screen.getByLabelText(t('comment.label')));
    await user.paste(`${payload} 2`);
    await user.click(screen.getByRole('button', { name: t('comment.save') }));
    await waitFor(() => expect(coaching.comments.map((c) => c.body)).toEqual([`${payload} 2`]));
    await expectText(`${payload} 2`);
  });

  test('T-182 the trainer name on an invitation (SCR-032)', async () => {
    const consent = fakeConsent({ invitations: [invitation({ trainerName: payload })] });
    renderApp({ route: `/invitatie#${TOKEN}`, account: CLIENT, data: { consent } });
    expect(await screen.findByRole('heading', { level: 1, name: t('inv.title', { trainer: payload }) })).toBeTruthy();
    await expectText(payload);
  });

  test('T-182 an exercise label read from an imported CSV file (SCR-052)', async () => {
    const transfer = fakeTransfer();
    const { user } = renderTransfer({ transfer });
    await chooseFile(user, csvFile(`03/04/2026;${payload};60;kg;5\n`));
    await chooseFormat(user, {
      delimiter: t('import.delimiter.semicolon'),
      dateOrder: t('import.date.dmy'),
      decimal: t('import.decimal.comma'),
    });
    await user.click(continueButton());
    await mapColumns(user, { date: 1, exercise: 2, load: 3, unit: 4, reps: 5 });
    await user.click(continueButton());
    await screen.findByRole('heading', { level: 2, name: t('import.exTitle') });
    await expectText(payload);
  });
});
