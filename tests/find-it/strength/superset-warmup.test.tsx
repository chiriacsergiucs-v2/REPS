// Task 237 (F-046 superset grouping) and Task 240 (F-049 warm-up marking) in the active workout (SCR-021) and the
// session view (SCR-022) at 390 and 1280 px, with the in-memory strength fake. Both features are not in the default
// test build (AWAITING_SELECTION), so each case turns its constant on and the "off" cases leave it off (T-201). The
// build-level absence is checked on the bundle by tests/build; here the screens must carry no control, block or marker.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { newDraft, addSet, type Exercise } from '../../../apps/web/src/domains/strength/index.ts';
import { assignGroup, setWarmup } from '@reps/domain-strength/model';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(async () => {
  await resetStrength();
  vi.unstubAllGlobals();
});

const GROUP = 'cccccccc-0000-4000-8000-000000000001' as Uuid;

type Seed = { exercise: Exercise; load: string; reps: number };

function startDraft(strength: FakeStrength, sets: Seed[]): Uuid[] {
  let draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  const ids = sets.map((_, i) => `eeeeeeee-0000-4000-8000-00000000010${i}` as Uuid);
  sets.forEach((s, i) => {
    draft = addSet(draft, {
      id: ids[i] as Uuid,
      exerciseId: s.exercise.id,
      exerciseName: s.exercise.name,
      loadValue: s.load as Decimal,
      loadUnit: 'kg',
      reps: s.reps,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    });
  });
  strength.draft = draft;
  return ids;
}

function twoExercises(strength: FakeStrength) {
  const squat = strength.seedExercise('Genuflexiuni');
  const row = strength.seedExercise('Ramat cu bara');
  return { squat, row };
}

describe.each(WIDTHS)('Task 237 F-046 supersets at %i px', (width) => {
  test('T-194 grouping from the exercise menu puts the sets of both exercises in one group; the cue names the partners', async () => {
    vi.stubGlobal('__FEATURE_F_046__', true);
    const strength = fakeStrength();
    const { squat, row } = twoExercises(strength);
    const curl = strength.seedExercise('Flexii biceps');
    const ids = startDraft(strength, [
      { exercise: squat, load: '80', reps: 5 },
      { exercise: row, load: '30', reps: 8 },
      { exercise: curl, load: '12', reps: 10 },
    ]);
    // A lone exercise joins an existing group (squat and row start grouped).
    if (strength.draft) strength.draft = assignGroup(strength.draft, ids.slice(0, 2), GROUP);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Flexii biceps' }) }));
    await user.click(
      await screen.findByRole('menuitem', { name: t('strength.superset.groupWith', { exercise: 'Genuflexiuni' }) }),
    );
    await waitFor(() => expect(new Set(strength.draft?.sets.map((s) => s.groupId)).size).toBe(1));
    expect(strength.draft?.sets.every((s) => s.groupId === GROUP)).toBe(true);
    expect(strength.draft?.sets.map((s) => [s.loadValue, s.reps])).toEqual([
      ['80', 5],
      ['30', 8],
      ['12', 10],
    ]);
    expect(
      await screen.findByText(t('strength.superset.with', { exercises: 'Genuflexiuni, Ramat cu bara' })),
    ).toBeTruthy();
    expectHeadingOutline();
  });

  test('T-194 two ungrouped exercises can be grouped from the exercise menu', async () => {
    vi.stubGlobal('__FEATURE_F_046__', true);
    const strength = fakeStrength();
    const { squat, row } = twoExercises(strength);
    startDraft(strength, [
      { exercise: squat, load: '80', reps: 5 },
      { exercise: row, load: '30', reps: 8 },
    ]);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }));
    await user.click(
      await screen.findByRole('menuitem', { name: t('strength.superset.groupWith', { exercise: 'Ramat cu bara' }) }),
    );
    await waitFor(() => expect(strength.draft?.sets[0]?.groupId).toBeDefined());
    expect(strength.draft?.sets[1]?.groupId).toBe(strength.draft?.sets[0]?.groupId);
  });

  test('T-194 ungrouping removes the group and the cue; a lone exercise offers no "Scoate din superset"', async () => {
    vi.stubGlobal('__FEATURE_F_046__', true);
    const strength = fakeStrength();
    const { squat, row } = twoExercises(strength);
    const ids = startDraft(strength, [
      { exercise: squat, load: '80', reps: 5 },
      { exercise: row, load: '30', reps: 8 },
    ]);
    if (strength.draft) strength.draft = assignGroup(strength.draft, ids, GROUP);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }));
    expect(
      screen.queryByRole('menuitem', { name: t('strength.superset.groupWith', { exercise: 'Ramat cu bara' }) }),
    ).toBeNull();
    await user.click(await screen.findByRole('menuitem', { name: t('strength.superset.ungroup') }));
    await waitFor(() => expect(strength.draft?.sets.find((s) => s.exerciseId === squat.id)?.groupId).toBeUndefined());
    // The other exercise keeps the group id (it is alone in it now), the cue of the squat is gone.
    expect(screen.queryByText(t('strength.superset.with', { exercises: 'Ramat cu bara' }))).toBeNull();
    await user.click(screen.getByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }));
    expect(screen.queryByRole('menuitem', { name: t('strength.superset.ungroup') })).toBeNull();
  });

  test('T-195 a new set of a grouped exercise joins its group', async () => {
    vi.stubGlobal('__FEATURE_F_046__', true);
    const strength = fakeStrength();
    const { squat, row } = twoExercises(strength);
    const ids = startDraft(strength, [
      { exercise: squat, load: '80', reps: 5 },
      { exercise: row, load: '30', reps: 8 },
    ]);
    if (strength.draft) strength.draft = assignGroup(strength.draft, ids, GROUP);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    const section = (await screen.findByRole('heading', { level: 2, name: 'Genuflexiuni' })).closest(
      'section',
    ) as HTMLElement;
    await user.click(within(section).getByRole('button', { name: rowName('active.addSet') }));
    await user.click(await screen.findByRole('button', { name: t('active.saveSet') }));
    await waitFor(() => expect(strength.draft?.sets).toHaveLength(3));
    const added = strength.draft?.sets[2];
    expect(added?.exerciseId).toBe(squat.id);
    expect(added?.groupId).toBe(GROUP);
  });

  test('T-196 the session view shows grouped sets together in the performed order, each exercise named; ungrouped as before', async () => {
    vi.stubGlobal('__FEATURE_F_046__', true);
    const strength = fakeStrength();
    const { squat, row } = twoExercises(strength);
    const curl = strength.seedExercise('Flexii biceps');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: squat, load: '80', unit: 'kg', reps: 5 },
        { exercise: row, load: '30', unit: 'kg', reps: 8 },
        { exercise: squat, load: '82.5', unit: 'kg', reps: 4 },
        { exercise: row, load: '32', unit: 'kg', reps: 7 },
        { exercise: curl, load: '12', unit: 'kg', reps: 10 },
      ],
    });
    const stored = strength.sessions.get(session.id);
    stored?.sets.forEach((s, i) => {
      if (i < 4) s.groupId = GROUP;
    });
    renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
    const block = await screen.findByRole('region', {
      name: t('strength.superset.groupTitle', { exercises: 'Genuflexiuni + Ramat cu bara' }),
    });
    const lines = within(block).getAllByRole('listitem');
    const expected = [
      `${t('session.setNumber', { n: '1' })} · ${t('strength.superset.set', { exercise: 'Genuflexiuni', summary: '80 kg × 5' })}`,
      `${t('session.setNumber', { n: '1' })} · ${t('strength.superset.set', { exercise: 'Ramat cu bara', summary: '30 kg × 8' })}`,
      `${t('session.setNumber', { n: '2' })} · ${t('strength.superset.set', { exercise: 'Genuflexiuni', summary: '82,5 kg × 4' })}`,
      `${t('session.setNumber', { n: '2' })} · ${t('strength.superset.set', { exercise: 'Ramat cu bara', summary: '32 kg × 7' })}`,
    ];
    expect(lines).toHaveLength(expected.length);
    lines.forEach((li, i) => expect(li.textContent?.startsWith(expected[i] as string)).toBe(true));
    // The ungrouped exercise keeps its own block with its plain set line.
    const own = screen.getByRole('heading', { level: 2, name: 'Flexii biceps' }).closest('section') as HTMLElement;
    expect(within(own).getByText('12 kg × 10')).toBeTruthy();
    expect(screen.queryByRole('heading', { level: 2, name: 'Genuflexiuni' })).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'Ramat cu bara' })).toBeNull();
    expectHeadingOutline();
  });

  test('T-201 with F-046 off the menu has no grouping item, no cue, and the session view has no grouped block', async () => {
    const strength = fakeStrength();
    const { squat, row } = twoExercises(strength);
    const ids = startDraft(strength, [
      { exercise: squat, load: '80', reps: 5 },
      { exercise: row, load: '30', reps: 8 },
    ]);
    if (strength.draft) strength.draft = assignGroup(strength.draft, ids, GROUP);
    const { user, unmount } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('exercise.menu', { exercise: 'Genuflexiuni' }) }));
    expect(screen.queryByRole('menuitem', { name: /superset/i })).toBeNull();
    expect(screen.queryByRole('menuitem', { name: /Grupează/ })).toBeNull();
    expect(screen.queryByText(/Superset/)).toBeNull();
    unmount();

    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: squat, load: '80', unit: 'kg', reps: 5 },
        { exercise: row, load: '30', unit: 'kg', reps: 8 },
      ],
    });
    strength.sessions.get(session.id)?.sets.forEach((s) => {
      s.groupId = GROUP;
    });
    renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
    expect(await screen.findByRole('heading', { level: 2, name: 'Genuflexiuni' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Ramat cu bara' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: /Superset/ })).toBeNull();
    expect(screen.queryByText(/Superset/)).toBeNull();
  });
});

describe.each(WIDTHS)('Task 240 F-049 warm-ups at %i px', (width) => {
  test('T-194 the toggle, found by role, marks and unmarks a set in the draft; the set stays in the list', async () => {
    vi.stubGlobal('__FEATURE_F_049__', true);
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [
      { exercise: row, load: '20', reps: 10 },
      { exercise: row, load: '40', reps: 8 },
    ]);
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    const first = await screen.findByRole('checkbox', { name: t('strength.warmup.toggle', { n: '1' }) });
    expect(first).toHaveProperty('checked', false);
    await user.click(first);
    await waitFor(() => expect(strength.draft?.sets[0]?.isWarmup).toBe(true));
    expect(strength.draft?.sets[1]?.isWarmup).toBeUndefined();
    expect(screen.getAllByRole('listitem').filter((li) => li.classList.contains('strength__set'))).toHaveLength(2);
    expect(screen.getByRole('checkbox', { name: t('strength.warmup.toggle', { n: '1' }) })).toHaveProperty(
      'checked',
      true,
    );
    await user.click(screen.getByRole('checkbox', { name: t('strength.warmup.toggle', { n: '1' }) }));
    await waitFor(() => expect(strength.draft?.sets[0]?.isWarmup).toBeUndefined());
    expect(screen.getByRole('checkbox', { name: t('strength.warmup.toggle', { n: '1' }) })).toHaveProperty(
      'checked',
      false,
    );
    expectHeadingOutline();
  });

  test('T-195 the mark survives a reload of the draft', async () => {
    vi.stubGlobal('__FEATURE_F_049__', true);
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [
      { exercise: row, load: '20', reps: 10 },
      { exercise: row, load: '40', reps: 8 },
    ]);
    const first = renderStrength({ route: '/antrenamente/activ', width, strength });
    await first.user.click(await screen.findByRole('checkbox', { name: t('strength.warmup.toggle', { n: '1' }) }));
    await waitFor(() => expect(strength.draft?.sets[0]?.isWarmup).toBe(true));
    first.unmount();
    renderStrength({ route: '/antrenamente/activ', width, strength });
    expect(await screen.findByRole('checkbox', { name: t('strength.warmup.toggle', { n: '1' }) })).toHaveProperty(
      'checked',
      true,
    );
    expect(screen.getByRole('checkbox', { name: t('strength.warmup.toggle', { n: '2' }) })).toHaveProperty(
      'checked',
      false,
    );
  });

  test('T-196 the marker shows on the set in the history; an unmarked set carries none', async () => {
    vi.stubGlobal('__FEATURE_F_049__', true);
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [
        { exercise: row, load: '20', unit: 'kg', reps: 10 },
        { exercise: row, load: '40', unit: 'kg', reps: 8 },
      ],
    });
    const warm = strength.sessions.get(session.id)?.sets[0];
    if (warm) warm.isWarmup = true;
    renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
    await screen.findByText('20 kg × 10');
    const items = screen.getAllByRole('listitem');
    const sets = items.filter((li) => li.classList.contains('strength__set'));
    expect(sets).toHaveLength(2);
    expect(within(sets[0] as HTMLElement).getByText(t('strength.warmup.label'))).toBeTruthy();
    expect(within(sets[1] as HTMLElement).queryByText(t('strength.warmup.label'))).toBeNull();
    expect(screen.getAllByText(t('strength.warmup.label'))).toHaveLength(1);
  });

  test('T-216 the marker shows on a frozen draft (unconfirmed finish) with no toggle', async () => {
    vi.stubGlobal('__FEATURE_F_049__', true);
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [
      { exercise: row, load: '20', reps: 10 },
      { exercise: row, load: '40', reps: 8 },
    ]);
    if (strength.draft) strength.draft = setWarmup(strength.draft, strength.draft.sets[0]?.id as Uuid, true);
    strength.finishFault = 'unconfirmed';
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.finish') }));
    expect(await screen.findByText(t('strength.warmup.label'))).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: t('strength.warmup.toggle', { n: '1' }) })).toBeNull();
    expect(screen.getAllByText(t('strength.warmup.label'))).toHaveLength(1);
  });

  test('T-201 with F-049 off there is no toggle and no marker in the draft or the history', async () => {
    const strength = fakeStrength();
    const row = strength.seedExercise('Ramat cu bara');
    startDraft(strength, [{ exercise: row, load: '20', reps: 10 }]);
    if (strength.draft) strength.draft = setWarmup(strength.draft, strength.draft.sets[0]?.id as Uuid, true);
    const { unmount } = renderStrength({ route: '/antrenamente/activ', width, strength });
    expect(await screen.findByRole('heading', { level: 2, name: 'Ramat cu bara' })).toBeTruthy();
    expect(screen.queryByRole('checkbox', { name: /Încălzire/ })).toBeNull();
    expect(screen.queryByText(t('strength.warmup.label'))).toBeNull();
    unmount();
    const session = strength.seedSession({
      date: '2026-12-07',
      sets: [{ exercise: row, load: '20', unit: 'kg', reps: 10 }],
    });
    const warm = strength.sessions.get(session.id)?.sets[0];
    if (warm) warm.isWarmup = true;
    renderStrength({ route: `/antrenamente/sesiune/${session.id}`, width, strength });
    expect(await screen.findByText('20 kg × 10')).toBeTruthy();
    expect(screen.queryByText(t('strength.warmup.label'))).toBeNull();
  });
});
