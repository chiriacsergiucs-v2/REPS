// SCR-070 Reassign sets (F-054, Task 245; screens.md; RT-46 `/antrenamente/exercitiu/:id/muta-seturi`) at 390 and
// 1280 px with the in-memory strength and coaching fakes. The client picks sets saved under the wrong exercise and the
// correct exercise, sees the move before anything is stored (the sets, and the sessions that carry trainer notes by
// date and count, never the text), and confirms. A failed note read blocks the confirm (QG-15). Confirm sends one
// `reassignSets` with the operation id the preview was made with, reused on a retry, and shows the result. T-194 (the
// happy path is reachable by role and visible Romanian text at both widths), T-195 and T-196 hold the layout rules in
// the browser layer; T-191 is the automated scan that `setup.tsx` runs after each test; T-216 is the Romanian formatting
// of the dates and counts. Texts come through `t()` and `tReassign()`.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { formatCivilDate, t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { tReassign } from '../../../packages/i18n/src/ro-reassign.ts';
import { pluralText } from '../../../apps/web/src/domains/strength/ui/shared.tsx';
import { fakeCoaching, note } from '../fakes/coaching.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from './strength-render.tsx';

afterEach(async () => {
  vi.restoreAllMocks();
  setOnline(true);
  await resetStrength();
});

const SOURCE = 'Ramat cu haltera';
const TARGET = 'Împins la piept';

/** Two sessions with three sets under the wrong exercise "Ramat cu haltera"; the correct one is "Împins la piept". */
function world() {
  const strength = fakeStrength();
  const wrong = strength.seedExercise(SOURCE);
  const right = strength.seedExercise(TARGET);
  const first = strength.seedSession({
    date: '2026-12-07',
    sets: [
      { exercise: wrong, load: '30', unit: 'kg', reps: 8 },
      { exercise: wrong, load: '30', unit: 'kg', reps: 10 },
    ],
  });
  const second = strength.seedSession({
    date: '2026-12-08',
    sets: [{ exercise: wrong, load: '32.5', unit: 'kg', reps: 8 }],
  });
  const coaching = fakeCoaching({
    me: CLIENT.id,
    role: 'client',
    notes: [note({ sessionId: second.id, body: '+2 repetări la 30 kg' })],
  });
  return { strength, wrong, right, first, second, coaching };
}
type World = ReturnType<typeof world>;

const open = (w: World, width: (typeof WIDTHS)[number]) =>
  renderStrength({
    route: `/antrenamente/exercitiu/${w.wrong.id}/muta-seturi`,
    width,
    strength: w.strength,
    data: { coaching: w.coaching },
  });

/** Ticks every set, picks the correct exercise and opens the preview. */
async function toPreview(user: ReturnType<typeof open>['user']) {
  await screen.findByRole('heading', { level: 1, name: tReassign('strength.reassign.title') });
  for (const box of await screen.findAllByRole('checkbox')) await user.click(box);
  await user.click(screen.getByRole('radio', { name: TARGET }));
  await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.preview') }));
  await screen.findByRole('heading', { level: 2, name: tReassign('strength.reassign.previewTitle') });
}

const exerciseOf = (strength: FakeStrength, date: string) =>
  [...strength.sessions.values()].find((s) => s.sessionDate === date)?.sets.map((x) => x.exerciseId);

describe.each(WIDTHS)('SCR-070 reassign at %i px', (width) => {
  test('T-194 pick: the heading, the source, one checkbox per set (newest first) and the other exercises as radios', async () => {
    const w = world();
    open(w, width);
    expect(await screen.findByRole('heading', { level: 1, name: tReassign('strength.reassign.title') })).toBeTruthy();
    expectHeadingOutline();
    expect(screen.getByText(tReassign('strength.reassign.from', { name: SOURCE }))).toBeTruthy();
    const group = screen.getByRole('group', { name: tReassign('strength.reassign.pick') });
    const boxes = within(group).getAllByRole('checkbox');
    expect(boxes).toHaveLength(3);
    expect(boxes[0]?.getAttribute('aria-label') ?? boxes[0]?.parentElement?.textContent).toContain('32,5 kg × 8');
    const target = screen.getByRole('radiogroup', { name: tReassign('strength.reassign.target') });
    expect(
      within(target)
        .getAllByRole('radio')
        .map((r) => r.getAttribute('value') ?? ''),
    ).toHaveLength(1);
    expect(within(target).getByRole('radio', { name: TARGET })).toBeTruthy();
    expect(within(target).queryByRole('radio', { name: SOURCE })).toBeNull();
  });

  test('no set chosen and no target chosen each say so, and nothing is sent', async () => {
    const w = world();
    const reassign = vi.spyOn(w.strength, 'reassignSets');
    const { user } = open(w, width);
    const previewButton = await screen.findByRole('button', { name: tReassign('strength.reassign.preview') });
    await user.click(previewButton);
    expect((await screen.findByRole('alert')).textContent).toBe(tReassign('strength.reassign.noneSelected'));
    await user.click((await screen.findAllByRole('checkbox'))[0] as HTMLElement);
    await user.click(previewButton);
    expect((await screen.findByRole('alert')).textContent).toBe(tReassign('strength.reassign.noTarget'));
    expect(reassign).not.toHaveBeenCalled();
  });

  test('T-216 the preview shows the move and names the sessions with trainer notes by date and count before any command is sent', async () => {
    const w = world();
    const reassign = vi.spyOn(w.strength, 'reassignSets');
    const { user } = open(w, width);
    await toPreview(user);
    expectHeadingOutline();
    expect(
      screen.getByText(pluralText(tReassign('strength.reassign.summary', { n: '3', from: SOURCE, to: TARGET }), 3)),
    ).toBeTruthy();
    expect(screen.getByText(tReassign('strength.reassign.unchanged'))).toBeTruthy();
    // The moving sets are listed as saved: nothing about them changes but the exercise.
    for (const summary of ['30 kg × 8', '30 kg × 10', '32,5 kg × 8']) expect(screen.getByText(summary)).toBeTruthy();
    // The notes section names the one session with a note (8 December, one note) and never the note text.
    expect(await screen.findByText(tReassign('strength.reassign.notesIntro'))).toBeTruthy();
    expect(
      screen.getByText(
        pluralText(
          tReassign('strength.reassign.notesItem', {
            date: formatCivilDate('2026-12-08' as CivilDate, 'dayMonth'),
            n: '1',
          }),
          1,
        ),
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/repetări la 30 kg/)).toBeNull();
    expect(screen.queryByText(formatCivilDate('2026-12-07' as CivilDate, 'dayMonth') + ': ')).toBeNull();
    expect(reassign).not.toHaveBeenCalled();
    expect(exerciseOf(w.strength, '2026-12-08')).toEqual([w.wrong.id]);
  });

  test('a preview with no trainer notes says none', async () => {
    const w = world();
    w.coaching.notes.length = 0;
    const { user } = open(w, width);
    await toPreview(user);
    expect(await screen.findByText(tReassign('strength.reassign.notesNone'))).toBeTruthy();
    expect(screen.queryByText(tReassign('strength.reassign.notesIntro'))).toBeNull();
  });

  test('a failed note read blocks the confirm with the reason; Încearcă din nou reads again and unblocks it', async () => {
    const w = world();
    const reassign = vi.spyOn(w.strength, 'reassignSets');
    const read = vi.spyOn(w.coaching, 'listSessionNotes').mockResolvedValue(err({ kind: 'offline' }) as never);
    const { user } = open(w, width);
    await toPreview(user);
    expect((await screen.findByRole('alert')).textContent).toBe(tReassign('strength.reassign.notesFailed'));
    const confirm = screen.getByRole('button', { name: tReassign('strength.reassign.confirm') });
    expect(confirm.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getAllByText(tReassign('strength.reassign.notesFailed')).length).toBeGreaterThan(1);
    await user.click(confirm);
    expect(reassign).not.toHaveBeenCalled();

    read.mockRestore();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: tReassign('strength.reassign.confirm') }).getAttribute('aria-disabled'),
      ).toBeNull(),
    );
    expect(screen.getByText(tReassign('strength.reassign.notesIntro'))).toBeTruthy();
  });

  test('offline the confirm is blocked with the offline reason and sends nothing', async () => {
    const w = world();
    const reassign = vi.spyOn(w.strength, 'reassignSets');
    const { user } = open(w, width);
    await toPreview(user);
    await screen.findByText(tReassign('strength.reassign.notesIntro'));
    setOnline(false);
    window.dispatchEvent(new Event('offline'));
    const confirm = await screen.findByRole('button', { name: tReassign('strength.reassign.confirm') });
    await waitFor(() => expect(confirm.getAttribute('aria-disabled')).toBe('true'));
    expect(screen.getByText(t('error.offlineWrite'))).toBeTruthy();
    await user.click(confirm);
    expect(reassign).not.toHaveBeenCalled();
  });

  test('Schimbă alegerea returns to the pick with the choice kept', async () => {
    const w = world();
    const { user } = open(w, width);
    await toPreview(user);
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.edit') }));
    const boxes = await screen.findAllByRole('checkbox');
    expect(boxes.every((b) => (b as HTMLInputElement).checked)).toBe(true);
    expect((screen.getByRole('radio', { name: TARGET }) as HTMLInputElement).checked).toBe(true);
  });

  test('T-194 confirm sends one reassignSets with the preview operation id, then shows the result and the way on', async () => {
    const w = world();
    const reassign = vi.spyOn(w.strength, 'reassignSets');
    const { user } = open(w, width);
    await toPreview(user);
    await screen.findByText(tReassign('strength.reassign.notesIntro'));
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.confirm') }));
    expect(await screen.findByText(pluralText(tReassign('strength.reassign.done', { n: '3' }), 3))).toBeTruthy();
    expect(reassign).toHaveBeenCalledTimes(1);
    const [input, command] = reassign.mock.calls[0] ?? [];
    expect(input?.exerciseId).toBe(w.right.id);
    expect([...(input?.setIds ?? [])].sort()).toEqual(
      [...w.strength.sessions.values()].flatMap((s) => s.sets.map((x) => x.id)).sort(),
    );
    expect(command?.operationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(command?.accountId).toBe(CLIENT.id);
    // The fake stores what the server would: the exercise of each set moved, each changed session at revision 2.
    expect(exerciseOf(w.strength, '2026-12-07')).toEqual([w.right.id, w.right.id]);
    expect(exerciseOf(w.strength, '2026-12-08')).toEqual([w.right.id]);
    expect([...w.strength.sessions.values()].map((s) => s.revision)).toEqual([2, 2]);
    expect(screen.getByRole('link', { name: tReassign('strength.reassign.toHistory') }).getAttribute('href')).toContain(
      `/antrenamente/exercitiu/${w.right.id}`,
    );
    expectHeadingOutline();
  });

  test('a failed confirm keeps the preview and its text; the retry sends the same operation id and shows the sessions with notes the server named', async () => {
    const w = world();
    const reassign = vi
      .spyOn(w.strength, 'reassignSets')
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValueOnce(
        ok({
          changedSetCount: 3,
          sessionsWithNotes: [
            { sessionId: w.second.id, sessionDate: '2026-12-08' as CivilDate, revision: 2, noteCount: 1 },
          ],
        }),
      );
    const { user } = open(w, width);
    await toPreview(user);
    await screen.findByText(tReassign('strength.reassign.notesIntro'));
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.confirm') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    expect(screen.getByRole('heading', { level: 2, name: tReassign('strength.reassign.previewTitle') })).toBeTruthy();
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.confirm') }));
    expect(await screen.findByText(pluralText(tReassign('strength.reassign.done', { n: '3' }), 3))).toBeTruthy();
    expect(reassign).toHaveBeenCalledTimes(2);
    expect(reassign.mock.calls[1]?.[1].operationId).toBe(reassign.mock.calls[0]?.[1].operationId);
    expect(reassign.mock.calls[1]?.[0]).toEqual(reassign.mock.calls[0]?.[0]);
    expect(screen.getByRole('heading', { level: 2, name: tReassign('strength.reassign.notesTitle') })).toBeTruthy();
    expect(
      screen.getByText(
        pluralText(
          tReassign('strength.reassign.notesItem', {
            date: formatCivilDate('2026-12-08' as CivilDate, 'dayMonth'),
            n: '1',
          }),
          1,
        ),
      ),
    ).toBeTruthy();
  });

  test('a set that is no longer the client\'s own answers "Unele seturi nu mai există"', async () => {
    const w = world();
    vi.spyOn(w.strength, 'reassignSets').mockResolvedValueOnce(err({ kind: 'not_found' }));
    const { user } = open(w, width);
    await toPreview(user);
    await screen.findByText(tReassign('strength.reassign.notesIntro'));
    await user.click(screen.getByRole('button', { name: tReassign('strength.reassign.confirm') }));
    expect((await screen.findByRole('alert')).textContent).toBe(tReassign('strength.reassign.gone'));
  });

  test('an exercise with no sets shows the empty text and no form', async () => {
    const w = world();
    const { user: _user } = renderStrength({
      route: `/antrenamente/exercitiu/${w.right.id}/muta-seturi`,
      width,
      strength: w.strength,
      data: { coaching: w.coaching },
    });
    void _user;
    expect(await screen.findByText(tReassign('strength.reassign.noSets'))).toBeTruthy();
    expect(screen.queryByRole('button', { name: tReassign('strength.reassign.preview') })).toBeNull();
  });
});
