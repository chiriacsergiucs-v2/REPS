// Journey-level find-it tests (docs/flow-05/ui-tests.md §3 › Journey-level find-it tests; T-194, QG-17; WP-072): each
// journey starts from the bare app at 390 and 1280 px and moves only by what a person finds, by role and visible
// Romanian text: no route is opened in the middle of a journey. All twelve are built: UIJ-01..UIJ-12 (UIJ-04, UIJ-06,
// UIJ-07, UIJ-08 and UIJ-10 added for G-084). A journey with two people (UIJ-04, UIJ-08) renders one app at a time,
// each on its own phone; the in-memory fakes of both people share the server state (the pair's grants, the notes, the
// sessions), as the database does. A second device of the same person (UIJ-07) writes through the same `data/`
// command the screen sends.
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { resetWizard, type SaveFile } from '../../../apps/web/src/domains/transfer/index.ts';
import { t } from '@reps/i18n';
import { tFoodMarks } from '@reps/i18n/food-marks';
import type { OperationId, Uuid } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';
import {
  ANA,
  clientRoute,
  LABEL,
  renderTrainer,
  resetCoaching,
  trainerWorld,
  type Trainer,
} from '../coaching/coaching-render.tsx';
import { signIn } from '../consent/helpers.ts';
import { fakeCoaching } from '../fakes/coaching.ts';
import { ALEX, connection, fakeConsent, invitation, seedHistory, TOKEN } from '../fakes/consent.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { fakeTransfer, type FakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import { importLabel, toPreview } from '../transfer/transfer-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/all.ts';
import '../modules/strength.ts';
import '../modules/coaching.ts';

const appPath = (): string => `${window.location.pathname}${window.location.search}`;

afterEach(async () => {
  await resetStrength();
  await resetCoaching();
  resetWizard();
});

/** One phone closes the app: unmounted, and a closing dialog's history step has landed. */
async function closeApp(): Promise<void> {
  cleanup();
  await new Promise((resolve) => setTimeout(resolve, 30));
}

/** SCR-024: picks the exercise by its typed name, creating it when the account has none by that name. */
async function pickExercise(user: UserEvent, name: string): Promise<void> {
  await user.click(await screen.findByRole('button', { name: t('active.addExercise') }));
  const picker = await screen.findByRole('dialog', { name: t('picker.title') });
  await user.type(within(picker).getByRole('textbox', { name: t('picker.search') }), name);
  const existing = within(picker).queryByRole('button', { name });
  await user.click(existing ?? within(picker).getByRole('button', { name: t('picker.create', { name }) }));
}

/** SCR-021: types a load in kg and the repetitions, then "Salvează setul". */
async function logSet(user: UserEvent, load: string, reps: string): Promise<void> {
  const loadField = await screen.findByRole('textbox', { name: t('set.load') });
  await user.clear(loadField);
  await user.type(loadField, load);
  await user.click(screen.getByRole('radio', { name: 'kg' }));
  const repsField = screen.getByRole('textbox', { name: t('set.reps') });
  await user.clear(repsField);
  await user.type(repsField, reps);
  await user.click(screen.getByRole('button', { name: t('active.saveSet') }));
}

/** Ana's side of the TV-016 pair: her own fakes, sharing the server state (grants, notes) with the trainer's. */
function anaSide(world: Trainer) {
  const consent = fakeConsent({ me: ANA.id });
  const pair = connection(ANA.id, { relationshipId: world.pair.relationshipId, grants: world.pair.grants });
  consent.connections.push(pair);
  seedHistory(consent, pair);
  const coaching = fakeCoaching({ me: ANA.id, role: 'client', notes: world.coaching.notes });
  return { consent, coaching };
}

/** The confirmed import also lands in the strength history (the server state the two fakes stand for). */
function importIntoHistory(transfer: FakeTransfer, strength: FakeStrength): void {
  transfer.exercises = strength.exercises;
  const importWorkouts = transfer.importWorkouts.bind(transfer);
  transfer.importWorkouts = async (payload, options) => {
    const answer = await importWorkouts(payload, options);
    if (!answer.ok) return answer;
    const created = new Map(payload.newExercises.map((e) => [e.tempId, strength.seedExercise(e.name).id]));
    for (const session of payload.sessions.filter((s) => answer.value.sessionIds.includes(s.id))) {
      strength.sessions.set(session.id, {
        id: session.id,
        clientId: CLIENT.id,
        sessionDate: session.sessionDate,
        source: 'imported',
        confirmedAt: '2026-12-08T10:00:00.000Z' as Instant,
        revision: 1,
        deletedAt: null,
        sets: session.sets.map((x) => ({
          id: x.id,
          exerciseId: (created.get(x.exerciseRef) ?? x.exerciseRef) as Uuid,
          exerciseName: '',
          position: x.position,
          loadValue: x.loadValue,
          loadUnit: x.loadUnit,
          reps: x.reps,
          excludedFromComparison: x.excludedFromComparison,
        })),
        operationId: null,
      });
    }
    return answer;
  };
}

describe.each(WIDTHS)('journeys at %i px', (width) => {
  test('UIJ-01 T-194 AC-F001-01 AC-F001-05 first launch: sign in, give consent, then the empty journal offers food and a workout', async () => {
    const identity = fakeIdentity({ consent: 'none' });
    const { user } = renderApp({ route: '/', width, data: { identity } });
    expect(await screen.findByRole('heading', { level: 1, name: t('auth.title') })).toBeTruthy();
    await signIn(user);
    // WP-065: the consent step comes before the first journal use (SCR-057).
    expect(await screen.findByRole('heading', { level: 1, name: t('consent.title') })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('consent.agree') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('journal.title') })).toBeTruthy();
    expect(identity.consents).toHaveLength(1);
    expect(screen.getByRole('button', { name: t('journal.addFood') })).toBeTruthy();
    expect(screen.getByRole('button', { name: t('journal.startWorkout') })).toBeTruthy();
    expect(screen.getByRole('navigation')).toBeTruthy();
    expectHeadingOutline();
  });

  test('UIJ-02 T-194 AC-F020-01 invited first launch: the link, sign-in, tick workouts, accept, the journal', async () => {
    const consent = fakeConsent({ invitations: [invitation()] });
    const { user } = renderApp({ route: `/invitatie#${TOKEN}`, width, account: null, data: { consent } });
    await waitFor(() => expect(appPath()).toBe(`/autentificare?next=${encodeURIComponent('/invitatie')}`));
    expect(window.location.href).not.toContain(TOKEN);
    await signIn(user);
    expect(await screen.findByRole('heading', { level: 1, name: t('inv.title', { trainer: ALEX.name }) })).toBeTruthy();
    await user.click(screen.getByRole('checkbox', { name: t('inv.shareWorkouts') }));
    await user.click(screen.getByRole('button', { name: t('inv.accept') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('journal.title') })).toBeTruthy();
    expect(consent.connections[0]?.grants.workouts.state).toBe('shared');
    expect(consent.connections[0]?.grants.nutrition.state).toBe('not_shared');
  });

  test('UIJ-11 T-194 AC-F020-01 invited by code: "Am un cod de invitație", sign in, type the code, accept', async () => {
    const consent = fakeConsent({ invitations: [invitation()] });
    const { user } = renderApp({ route: '/', width, account: null, data: { consent } });
    await user.click(await screen.findByRole('link', { name: t('conn.haveCode') }));
    await signIn(user);
    expect(await screen.findByRole('heading', { level: 1, name: t('code.title') })).toBeTruthy();
    await user.type(screen.getByLabelText(t('code.label')), 'K7Q4M-ZX2PA');
    await user.click(screen.getByRole('button', { name: t('action.continue') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('inv.title', { trainer: ALEX.name }) })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('inv.accept') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('journal.title') })).toBeTruthy();
    expect(consent.connections).toHaveLength(1);
  });

  test('UIJ-03 T-194 AC-F014-01 AC-F017-03 first food value: 60 kcal per 100 g × 150 g shows "90 kcal" and the day total', async () => {
    const food = fakeFood();
    const { user } = renderApp({ route: '/', width, account: CLIENT, data: { food } });
    await user.click(await screen.findByRole('button', { name: t('journal.addFood') }));
    await user.click(await screen.findByRole('link', { name: t('food.add.label') }));
    // A new entry opens on Recente (drawn default); the label form is the Manual tab.
    await user.click(await screen.findByRole('radio', { name: tFoodMarks('food.add.manual') }));
    await user.type(await screen.findByRole('textbox', { name: t('food.form.value') }), '60');
    await user.click(screen.getByRole('radio', { name: t('food.unit.kcal') }));
    await user.click(screen.getByRole('radio', { name: t('food.basis.per100g') }));
    await user.type(screen.getByRole('textbox', { name: t('food.form.portion') }), '150');
    expect(screen.getByRole('status', { name: t('food.form.preview') }).textContent).toBe('90 kcal');
    await user.click(screen.getByRole('button', { name: t('food.form.save') }));
    expect(await screen.findByText(t('food.day.total', { kcal: '90', entries: '1 intrare' }))).toBeTruthy();
    expectHeadingOutline();
  });

  test('UIJ-05 T-194 AC-F018-01 AC-F018-02 daily workout: prefilled "din 7 dec.", reps changed, saved, finished', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu haltera');
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }] });
    const { user } = renderStrength({ route: '/', width, strength });
    await user.click(await screen.findByRole('link', { name: t('nav.workouts') }));
    await user.click(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    await user.click(await screen.findByRole('button', { name: t('active.addExercise') }));
    const picker = await screen.findByRole('dialog', { name: t('picker.title') });
    await user.type(within(picker).getByRole('textbox', { name: t('picker.search') }), 'Ramat');
    await user.click(within(picker).getByRole('button', { name: 'Ramat cu haltera' }));
    const load = await screen.findByRole('textbox', { name: t('set.load') });
    await waitFor(() => expect((load as HTMLInputElement).value).toBe('30'));
    expect(screen.getByText(t('active.prefillFrom', { date: '7 dec.' }))).toBeTruthy();
    const reps = screen.getByRole('textbox', { name: t('set.reps') });
    await user.clear(reps);
    await user.type(reps, '10');
    await user.click(screen.getByRole('button', { name: t('active.saveSet') }));
    expect(await screen.findByText('30 kg × 10')).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('active.finish') }));
    expect(
      await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '8 dec. 2026' }) }),
    ).toBeTruthy();
    expect(screen.getByText('30 kg × 10')).toBeTruthy();
  });

  test('UIJ-09 T-194 AC-F060-01 export: Cont → export → the scope text → "Descarcă fișierul"', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: row, load: '30', unit: 'kg', reps: 8 }] });
    const files: Parameters<SaveFile>[0][] = [];
    const { user } = renderStrength({ route: '/', width, strength, save: (file) => files.push(file) });
    await user.click(await screen.findByRole('link', { name: t('nav.account') }));
    await user.click(await screen.findByRole('link', { name: t('account.export') }));
    expect(await screen.findByText(t('export.scope'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('export.download') }));
    await waitFor(() => expect(files).toHaveLength(1));
    expect(files[0]?.text).toContain('Ramat cu bara');
  });

  test('UIJ-12 T-194 F-090 trainer read path: client row → sessions → "Data trecută" → the food day with no total', async () => {
    const world = trainerWorld();
    const { user } = renderTrainer(world, { route: '/', width });
    await user.click(await screen.findByRole('link', { name: t('nav.account') }));
    await user.click(await screen.findByRole('link', { name: t('nav.connections') }));
    await user.click(await screen.findByRole('link', { name: new RegExp(LABEL) }));
    await waitFor(() => expect(appPath()).toBe(href(clientRoute(world))));
    await user.click(await screen.findByRole('link', { name: /8 dec\./ }));
    expect(await screen.findByText(`${t('trainer.previousSession', { date: '7 dec.' })} 30 kg × 8`)).toBeTruthy();
    // SCR-044 has no Back control; the person returns through the navigation and the client row.
    await user.click(await screen.findByRole('link', { name: t('nav.account') }));
    await user.click(screen.getByRole('link', { name: t('nav.connections') }));
    await user.click(await screen.findByRole('link', { name: new RegExp(LABEL) }));
    await user.click(await screen.findByRole('link', { name: t('client.foodToday') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('tfood.title', { label: LABEL }) })).toBeTruthy();
    expect(await screen.findByText('Gustare')).toBeTruthy();
    expect(document.body.textContent ?? '').not.toMatch(/Energie înregistrată|Total|total/);
  });

  test('UIJ-04 T-194 AC-F022-01 invited value: Ana finishes, Alex adds a note on SCR-044, Ana reads it on SCR-022', async () => {
    const world = trainerWorld();
    const ana = anaSide(world);
    const strength = fakeStrength(ANA.id);
    strength.seedExercise('Ramat cu haltera');

    // Ana's phone: the workout is finished from the bare app.
    const first = renderStrength({ route: '/', width, strength, account: ANA, data: { consent: ana.consent } });
    await first.user.click(await screen.findByRole('link', { name: t('nav.workouts') }));
    await first.user.click(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    await pickExercise(first.user, 'Ramat cu haltera');
    await logSet(first.user, '30', '10');
    await first.user.click(await screen.findByRole('button', { name: t('active.finish') }));
    expect(
      await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '8 dec. 2026' }) }),
    ).toBeTruthy();
    await closeApp();

    // Alex's phone: his read path finds the session Ana confirmed (the server shares it under the grant).
    const [finishedId] = [...strength.sessions.keys()];
    const finished = await strength.getSession(finishedId as Uuid);
    if (!finished.ok) throw new Error('the finished session is not stored');
    world.reads.sessions.splice(0, world.reads.sessions.length, finished.value);
    const second = renderTrainer(world, { route: '/', width });
    await second.user.click(await screen.findByRole('link', { name: t('nav.account') }));
    await second.user.click(await screen.findByRole('link', { name: t('nav.connections') }));
    await second.user.click(await screen.findByRole('link', { name: new RegExp(LABEL) }));
    await second.user.click(await screen.findByRole('link', { name: /8 dec\./ }));
    expect(await screen.findByText('30 kg × 10')).toBeTruthy();
    await second.user.type(await screen.findByLabelText(t('note.label')), '+2 repetări la 30 kg');
    await second.user.click(screen.getByRole('button', { name: t('note.publish') }));
    expect(await screen.findByText(t('note.published'))).toBeTruthy();
    await closeApp();

    // Ana's phone again: the note is on her session, with Alex's name.
    const third = renderStrength({
      route: '/',
      width,
      strength,
      account: ANA,
      data: { consent: ana.consent, coaching: ana.coaching },
    });
    await third.user.click(await screen.findByRole('link', { name: t('nav.workouts') }));
    await third.user.click(await screen.findByRole('link', { name: /Ramat cu haltera/ }));
    const heading = await screen.findByRole('heading', { level: 2, name: t('session.notes') });
    const notes = heading.closest('section');
    if (!notes) throw new Error('the notes heading is not inside a section');
    const article = await within(notes).findByRole('article');
    expect(within(article).getByText('+2 repetări la 30 kg')).toBeTruthy();
    expect(within(article).getByText(new RegExp(`^${ALEX.name} · `))).toBeTruthy();
    expectHeadingOutline();
  });

  test('UIJ-06 T-194 AC-F019-02 return with a draft: two sets saved, the app closed, a launch at / resumes without a tap', async () => {
    const strength = fakeStrength();
    const first = renderStrength({ route: '/', width, strength });
    await first.user.click(await screen.findByRole('link', { name: t('nav.workouts') }));
    await first.user.click(await screen.findByRole('button', { name: t('journal.startWorkout') }));
    await pickExercise(first.user, 'Ramat cu bara');
    await logSet(first.user, '30', '8');
    expect(await screen.findByText('30 kg × 8')).toBeTruthy();
    await logSet(first.user, '30', '10');
    expect(await screen.findByText('30 kg × 10')).toBeTruthy();
    await closeApp();

    renderStrength({ route: '/', width, strength });
    expect(await screen.findByText(t('active.resumed'))).toBeTruthy();
    expect(appPath()).toBe(href('/antrenamente/activ'));
    expect(screen.getAllByText(/^30 kg × \d+$/).map((el) => el.textContent)).toEqual(['30 kg × 8', '30 kg × 10']);
    expectHeadingOutline();
  });

  test('UIJ-07 T-194 AC-F004-04 correction conflict: two edits from revision 1, the second shows "Valoarea actuală"', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const seeded = strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: row, load: '30', unit: 'kg', reps: 8 },
        { exercise: row, load: '30', unit: 'kg', reps: 10 },
      ],
    });
    const { user } = renderStrength({ route: '/', width, strength });
    await user.click(await screen.findByRole('link', { name: t('nav.workouts') }));
    await user.click(await screen.findByRole('link', { name: /Ramat cu bara/ }));
    expect(
      await screen.findByRole('heading', { level: 1, name: t('session.title', { date: '7 dec. 2026' }) }),
    ).toBeTruthy();

    // The first edit, from Ana's other device, also starts from revision 1 and lands first: 30 × 10 becomes 30 × 9.
    const other = await strength.reviseSession(
      {
        sessionId: seeded.id,
        baseRevision: 1,
        sessionDate: '2026-12-07' as CivilDate,
        sets: seeded.sets.map((x) => ({
          id: x.id,
          exerciseId: x.exerciseId,
          position: x.position,
          loadValue: x.loadValue,
          loadUnit: x.loadUnit,
          reps: x.position === 2 ? 9 : x.reps,
        })),
      },
      { operationId: '20000000-0000-4000-8000-000000000001' as OperationId, accountId: CLIENT.id },
    );
    expect(other.ok).toBe(true);

    // The second edit, on this phone, still carries revision 1: 30 × 10 becomes 30 × 8.
    await user.click(screen.getAllByRole('button', { name: rowName('active.editSet') })[1] as HTMLElement);
    const dialog = await screen.findByRole('dialog', { name: t('active.editSet') });
    const reps = within(dialog).getByRole('textbox', { name: t('set.reps') });
    await user.clear(reps);
    await user.type(reps, '8');
    await user.click(within(dialog).getByRole('button', { name: t('action.saveChanges') }));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    expect(screen.getByRole('heading', { name: t('conflict.current') })).toBeTruthy();
    expect(screen.getByRole('heading', { name: t('conflict.mine') })).toBeTruthy();
    expect(screen.getByRole('button', { name: t('conflict.reapply') })).toBeTruthy();
    // Nothing of the second edit was stored: the server keeps the first edit.
    const stored = strength.sessions.get(seeded.id);
    expect(stored?.revision).toBe(2);
    expect(stored?.sets.map((x) => x.reps)).toEqual([8, 9]);
  });

  test('UIJ-08 T-194 AC-F021-01 revoke while the trainer view is open: Ana revokes on SCR-033, Alex sees denied on focus', async () => {
    const world = trainerWorld();
    const ana = anaSide(world);
    let confirm: () => void = () => undefined;
    ana.consent.gate = new Promise<void>((resolve) => {
      confirm = resolve;
    });

    // Ana's phone: SCR-033 "Revocă", then SCR-034 "Revocă". The request is sent; the server has not answered yet.
    const first = renderApp({ route: '/', width, account: ANA, data: { consent: ana.consent } });
    await first.user.click(await screen.findByRole('link', { name: t('nav.account') }));
    await first.user.click(await screen.findByRole('link', { name: t('nav.connections') }));
    await first.user.click(await screen.findByRole('link', { name: new RegExp(ALEX.name) }));
    const workouts = await screen.findByRole('group', { name: t('sharing.workouts') });
    await first.user.click(within(workouts).getByRole('button', { name: t('sharing.revoke') }));
    const confirmDialog = screen.getByRole('alertdialog', {
      name: t('sharing.confirmRevokeWorkouts', { trainer: ALEX.name }),
    });
    await first.user.click(within(confirmDialog).getByRole('button', { name: t('sharing.revoke') }));
    expect(await within(workouts).findByText(t('sharing.requested'))).toBeTruthy();
    await closeApp();

    // Alex's phone: SCR-044 is open on the 8 Dec session while the revocation is still pending.
    const second = renderTrainer(world, { route: '/', width });
    await second.user.click(await screen.findByRole('link', { name: t('nav.account') }));
    await second.user.click(await screen.findByRole('link', { name: t('nav.connections') }));
    await second.user.click(await screen.findByRole('link', { name: new RegExp(LABEL) }));
    await waitFor(() => expect(appPath()).toBe(href(clientRoute(world))));
    await second.user.click(await screen.findByRole('link', { name: /8 dec\./ }));
    expect(await screen.findByText('30 kg × 10')).toBeTruthy();

    // The server confirms the revocation; Alex comes back to the open view.
    confirm();
    await waitFor(() => expect(world.pair.grants.workouts.state).toBe('not_shared'));
    fireEvent.focus(window);
    expect(await screen.findByText(t('error.denied'))).toBeTruthy();
    expect(screen.queryByText('30 kg × 10')).toBeNull();
    await closeApp();

    // Ana's phone again: the confirmed state reads "Nepartajat".
    const third = renderApp({ route: '/', width, account: ANA, data: { consent: ana.consent } });
    await third.user.click(await screen.findByRole('link', { name: t('nav.account') }));
    await third.user.click(await screen.findByRole('link', { name: t('nav.connections') }));
    await third.user.click(await screen.findByRole('link', { name: new RegExp(ALEX.name) }));
    const row = await screen.findByRole('group', { name: t('sharing.workouts') });
    expect(await within(row).findByText(t('sharing.notShared'))).toBeTruthy();
  });

  test('UIJ-10 T-194 AC-F023-01 AC-F023-06 import after the first value: the SCR-020 offer, five steps, the history', async () => {
    const strength = fakeStrength();
    const squat = strength.seedExercise('Genuflexiuni');
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: squat, load: '60', unit: 'kg', reps: 5 }] });
    const transfer = fakeTransfer();
    importIntoHistory(transfer, strength);
    const { user } = renderStrength({ route: '/', width, strength, data: { transfer } });
    await user.click(await screen.findByRole('link', { name: t('nav.workouts') }));
    await user.click(await screen.findByRole('link', { name: t('workouts.import') }));
    expect(await screen.findByRole('heading', { level: 1, name: t('import.title') })).toBeTruthy();
    // A day-first, decimal-comma file (the SCR-050 choices in toPreview): 3 Apr 62,5 kg × 5 and 5 Apr 20 kg × 10.
    await toPreview(user, '03/04/2026;Genuflexiuni;62,5;kg;5\n05/04/2026;Fandări;20;kg;10\n', {
      Genuflexiuni: t('import.exSuggested', { name: 'Genuflexiuni' }),
      Fandări: t('import.exCreate', { label: 'Fandări' }),
    });
    await user.click(await screen.findByRole('button', { name: importLabel(2) }));
    expect(await screen.findByRole('heading', { level: 2, name: t('import.doneTitle') })).toBeTruthy();
    expect(screen.getByText(t('import.doneSummary', { sets: '2', sessions: '2' }))).toBeTruthy();
    await user.click(screen.getByRole('link', { name: t('import.seeWorkouts') }));
    expect(await screen.findByRole('heading', { level: 2, name: t('workouts.history') })).toBeTruthy();
    const rows = await screen.findAllByRole('link', { name: /Genuflexiuni|Fandări/ });
    expect(rows.map((r) => r.textContent ?? '')).toEqual([
      expect.stringContaining('7 dec.'),
      expect.stringContaining('5 apr.'),
      expect.stringContaining('3 apr.'),
    ]);
    await user.click(rows[2] as HTMLElement);
    expect(await screen.findByText('62,5 kg × 5')).toBeTruthy();
  });
});
