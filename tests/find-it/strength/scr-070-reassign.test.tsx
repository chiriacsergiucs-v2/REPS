// SCR-070 Reassign sets (Task 245, RT-46, F-054; screens.md; ui-tests.md §3) at 390 and 1280 px with the in-memory
// strength fake and the in-memory coaching fake for the trainer-note counts: the preview names the move and the
// sessions with trainer notes before any command is sent, a failed note read blocks the confirm, the confirm sends one
// `reassignSets` on the preview's operation id and shows the result, and a build without F-054 carries no route and no
// link (T-201; the `strength__reassign` bundle marker is in tests/build/bundle-presence.test.ts).
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import { pluralText } from '../../../apps/web/src/domains/strength/ui/shared.tsx';
import { t } from '@reps/i18n';
import { tReassign } from '../../../packages/i18n/src/ro-reassign.ts';
import { err } from '@reps/shared/result';
import { fakeCoaching, note } from '../fakes/coaching.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { appPath, renderStrength, resetStrength, setOnline } from './strength-render.tsx';
import '../modules/strength.ts';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
  vi.unstubAllGlobals();
  vi.resetModules();
});

function seed() {
  const strength = fakeStrength();
  const wrong = strength.seedExercise('Genuflexiuni');
  const right = strength.seedExercise('Ramat cu bara');
  const older = strength.seedSession({
    date: '2026-12-01',
    sets: [
      { exercise: wrong, load: '30', unit: 'kg', reps: 8 },
      { exercise: wrong, load: '35', unit: 'kg', reps: 6 },
    ],
  });
  const newer = strength.seedSession({
    date: '2026-12-05',
    sets: [{ exercise: wrong, load: '40', unit: 'kg', reps: 5 }],
  });
  return { strength, wrong, right, older, newer };
}

/** Wraps `reassignSets` so the calls are recorded; `fail` answers the first call with an unconfirmed error. */
function spyReassign(strength: FakeStrength, options: { failFirst?: boolean } = {}) {
  const calls: { setIds: readonly string[]; exerciseId: string; operationId: string }[] = [];
  const real = strength.reassignSets.bind(strength);
  let first = options.failFirst === true;
  strength.reassignSets = async (input, meta) => {
    calls.push({ setIds: input.setIds, exerciseId: input.exerciseId, operationId: meta.operationId });
    if (first) {
      first = false;
      return err({ kind: 'unconfirmed' });
    }
    return real(input, meta);
  };
  return calls;
}

describe.each(WIDTHS)('SCR-070 at %i px', (width) => {
  test('T-194 the preview shows the move and names the sessions with trainer notes before any command is sent', async () => {
    const { strength, wrong, right, older, newer } = seed();
    const calls = spyReassign(strength);
    const coaching = fakeCoaching({
      me: CLIENT.id,
      role: 'client',
      notes: [note({ sessionId: older.id }), note({ sessionId: older.id }), note({ sessionId: older.id })],
    });
    const { user } = renderStrength({
      route: `/antrenamente/exercitiu/${wrong.id}/muta-seturi`,
      width,
      strength,
      data: { coaching },
    });
    expect(await screen.findByRole('heading', { level: 1, name: tReassign('strength.reassign.title') })).toBeTruthy();
    expect(screen.getByText(tReassign('strength.reassign.from', { name: 'Genuflexiuni' }))).toBeTruthy();
    expectHeadingOutline();
    const boxes = screen.getAllByRole('checkbox');
    expect(boxes).toHaveLength(3);
    // The newest session is listed first, the sets of a session in their saved order.
    expect(boxes.map((b) => b.closest('label')?.textContent)).toEqual([
      expect.stringContaining('40 kg × 5'),
      expect.stringContaining('30 kg × 8'),
      expect.stringContaining('35 kg × 6'),
    ]);

    // Nothing chosen, then no exercise chosen: each shows its field text and sends nothing.
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.preview') }));
    expect(screen.getByText(tReassign('strength.reassign.noneSelected'))).toBeTruthy();
    await user.click(boxes[1] as HTMLElement);
    await user.click(boxes[2] as HTMLElement);
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.preview') }));
    expect(screen.getByText(tReassign('strength.reassign.noTarget'))).toBeTruthy();
    expect(calls).toHaveLength(0);

    await user.click(screen.getByRole('radio', { name: 'Ramat cu bara' }));
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.preview') }));
    expect(
      await screen.findByRole('heading', { level: 2, name: tReassign('strength.reassign.previewTitle') }),
    ).toBeTruthy();
    expect(
      screen.getByText(
        pluralText(tReassign('strength.reassign.summary', { n: '2', from: 'Genuflexiuni', to: 'Ramat cu bara' }), 2),
      ),
    ).toBeTruthy();
    expect(screen.getByText(tReassign('strength.reassign.unchanged'))).toBeTruthy();
    expect(screen.getByText('30 kg × 8')).toBeTruthy();
    expect(screen.getByText('35 kg × 6')).toBeTruthy();
    expect(screen.queryByText('40 kg × 5')).toBeNull();
    // The older session carries three trainer notes (a count, never the text); the newer one none.
    expect(await screen.findByText(tReassign('strength.reassign.notesIntro'))).toBeTruthy();
    expect(
      screen.getByText(pluralText(tReassign('strength.reassign.notesItem', { date: '1 dec.', n: '3' }), 3)),
    ).toBeTruthy();
    expect(screen.queryByText(/\+2 repetări/)).toBeNull();
    expect(screen.getByRole('button', { name: tReassign('strength.reassign.confirm') })).toBeTruthy();
    expect(calls).toHaveLength(0);
    expect(strength.sessions.get(older.id)?.revision).toBe(1);
    expect(strength.sessions.get(newer.id)?.sets[0]?.exerciseId).toBe(wrong.id);
    expect(right.id).toBeTruthy();
    expectHeadingOutline();
  });

  test('T-195 a session without trainer notes is named by none: "Nicio sesiune afectată nu are note"', async () => {
    const { strength, wrong } = seed();
    const { user } = renderStrength({ route: `/antrenamente/exercitiu/${wrong.id}/muta-seturi`, width, strength });
    await user.click((await screen.findAllByRole('checkbox'))[0] as HTMLElement);
    await user.click(screen.getByRole('radio', { name: 'Ramat cu bara' }));
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.preview') }));
    expect(await screen.findByText(tReassign('strength.reassign.notesNone'))).toBeTruthy();
    expect(
      screen.getByText(
        pluralText(tReassign('strength.reassign.summary', { n: '1', from: 'Genuflexiuni', to: 'Ramat cu bara' }), 1),
      ),
    ).toBeTruthy();
  });

  test('T-196 a failed note read blocks the confirm with its reason and sends nothing; Retry reads again', async () => {
    const { strength, wrong } = seed();
    const calls = spyReassign(strength);
    const coaching = fakeCoaching({ me: CLIENT.id, role: 'client' });
    let failing = true;
    const read = coaching.countSessionNotes.bind(coaching);
    coaching.countSessionNotes = async (input) => (failing ? err({ kind: 'offline' }) : read(input));
    const { user } = renderStrength({
      route: `/antrenamente/exercitiu/${wrong.id}/muta-seturi`,
      width,
      strength,
      data: { coaching },
    });
    await user.click((await screen.findAllByRole('checkbox'))[0] as HTMLElement);
    await user.click(screen.getByRole('radio', { name: 'Ramat cu bara' }));
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.preview') }));
    expect((await screen.findByRole('alert')).textContent).toBe(tReassign('strength.reassign.notesFailed'));
    const confirm = screen.getByRole('button', { name: tReassign('strength.reassign.confirm') });
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    expect(
      within(confirm.closest('.btn-wrap') as HTMLElement).getByText(tReassign('strength.reassign.notesFailed')),
    ).toBeTruthy();
    await user.click(confirm);
    expect(calls).toHaveLength(0);
    failing = false;
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(tReassign('strength.reassign.notesNone'))).toBeTruthy();
    expect(
      screen.getByRole('button', { name: tReassign('strength.reassign.confirm') }).getAttribute('aria-disabled'),
    ).toBeNull();
    expect(calls).toHaveLength(0);
  });

  test('T-216 the confirm sends one reassignSets; a retry after "unconfirmed" reuses the operation id; the result is shown', async () => {
    const { strength, wrong, right, older, newer } = seed();
    const calls = spyReassign(strength, { failFirst: true });
    const { user } = renderStrength({ route: `/antrenamente/exercitiu/${wrong.id}/muta-seturi`, width, strength });
    const boxes = await screen.findAllByRole('checkbox');
    await user.click(boxes[0] as HTMLElement);
    await user.click(boxes[1] as HTMLElement);
    await user.click(screen.getByRole('radio', { name: 'Ramat cu bara' }));
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.preview') }));
    await screen.findByText(tReassign('strength.reassign.notesNone'));
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.confirm') }));
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: tReassign('strength.reassign.previewTitle') })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.confirm') }));
    expect(await screen.findByText(pluralText(tReassign('strength.reassign.done', { n: '2' }), 2))).toBeTruthy();
    expect(calls).toHaveLength(2);
    expect(calls[1]?.operationId).toBe(calls[0]?.operationId);
    expect(calls[1]?.exerciseId).toBe(right.id);
    expect(calls[1]?.setIds).toEqual(calls[0]?.setIds);
    expect(calls[1]?.setIds).toHaveLength(2);
    // Only the exercise reference changed, on the two chosen sets; each changed session is one revision on.
    expect(strength.sessions.get(newer.id)?.sets[0]?.exerciseId).toBe(right.id);
    expect(strength.sessions.get(older.id)?.sets.map((s) => s.exerciseId)).toEqual([right.id, wrong.id]);
    expect(strength.sessions.get(newer.id)?.revision).toBe(2);
    expect(strength.sessions.get(older.id)?.revision).toBe(2);
    expect(screen.getByRole('link', { name: tReassign('strength.reassign.toHistory') }).getAttribute('href')).toBe(
      href(`/antrenamente/exercitiu/${right.id}`),
    );
  });

  test('T-216 a set that is gone says so and keeps the preview', async () => {
    const { strength, wrong } = seed();
    strength.reassignSets = async () => err({ kind: 'not_found' });
    const { user } = renderStrength({ route: `/antrenamente/exercitiu/${wrong.id}/muta-seturi`, width, strength });
    await user.click((await screen.findAllByRole('checkbox'))[0] as HTMLElement);
    await user.click(screen.getByRole('radio', { name: 'Ramat cu bara' }));
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.preview') }));
    await screen.findByText(tReassign('strength.reassign.notesNone'));
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.confirm') }));
    expect(await screen.findByText(tReassign('strength.reassign.gone'))).toBeTruthy();
  });

  test('T-194 the exercise history links to SCR-070 and the link opens it', async () => {
    const { strength, wrong } = seed();
    const { user } = renderStrength({ route: `/antrenamente/exercitiu/${wrong.id}`, width, strength });
    await user.click(await screen.findByRole('link', { name: tReassign('strength.reassign.link') }));
    await waitFor(() => expect(appPath()).toBe(href(`/antrenamente/exercitiu/${wrong.id}/muta-seturi`)));
    expect(await screen.findByRole('heading', { level: 1, name: tReassign('strength.reassign.title') })).toBeTruthy();
  });

  test('T-201 with F-054 off the exercise history has no link and the route is not the screen', async () => {
    vi.stubGlobal('__FEATURE_F_054__', false);
    const { strength, wrong } = seed();
    renderStrength({ route: `/antrenamente/exercitiu/${wrong.id}`, width, strength });
    expect(await screen.findByRole('heading', { level: 1, name: 'Genuflexiuni' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: tReassign('strength.reassign.link') })).toBeNull();
  });
});

describe('T-201 the SCR-070 route (RT-46)', () => {
  const PATH = '/antrenamente/exercitiu/7e000000-0000-4000-8000-00000000e001/muta-seturi';
  async function match(off: string[]) {
    vi.resetModules();
    for (const feature of off) vi.stubGlobal(feature, false);
    const routes = await import('../../../apps/web/src/app/routes.ts');
    return routes.matchRoute(PATH)?.route.id;
  }

  test('the route is in the table with F-018 and F-054 on', async () => {
    expect(await match([])).toBe('RT-46');
  });

  test.each(['__FEATURE_F_018__', '__FEATURE_F_054__'])('the route is absent with %s off', async (gate) => {
    expect(await match([gate])).not.toBe('RT-46');
  });
});
