// UI audit 2027-01-01, workouts: the set form opens without the keyboard on a touch screen, the date sits in a closed
// row, the pause is on the exercise, the picker marks what is already in the workout, the activity sheet asks before it
// drops input, the graph keeps its table closed, history names each date once, the list of workouts pages by ten with the
// weekday and heaviest set, and a refused plate calculation is said on its field.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { addSet, newDraft, type WorkoutDraft } from '../../../apps/web/src/domains/strength/index.ts';
import type { Decimal } from '@reps/shared/decimal';
import { tActivity } from '../../../packages/i18n/src/ro-activity.ts';
import { fakeStrength, type FakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS, type Width } from '../setup.tsx';
import { renderStrength, resetStrength, ZONE } from './strength-render.tsx';
import '../modules/strength.ts';

const schedule = vi.hoisted(() => ({ readWeekSchedule: vi.fn() }));
vi.mock('@reps/domain-strength', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  backendScheduleServer: schedule,
}));

afterEach(async () => {
  await resetStrength();
  vi.unstubAllGlobals();
});

const NAME = 'Genuflexiuni';

function workout(width: Width) {
  const strength = fakeStrength();
  const squat = strength.seedExercise(NAME);
  strength.draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: ZONE,
  });
  return { squat, ...renderStrength({ route: '/antrenamente/activ', width, strength }), strength };
}

async function pick(view: ReturnType<typeof workout>) {
  await view.user.click(await screen.findByRole('button', { name: t('active.addExercise') }));
  await view.user.click(await screen.findByRole('button', { name: new RegExp(NAME) }));
  return screen.findByRole('region', { name: t('active.setForm', { exercise: NAME }) });
}

async function saveSet(view: ReturnType<typeof workout>) {
  await view.user.type(screen.getByRole('textbox', { name: t('set.load') }), '60');
  await view.user.type(screen.getByRole('textbox', { name: t('set.reps') }), '5');
  await view.user.click(screen.getByRole('radio', { name: 'kg' }));
  await view.user.click(screen.getByRole('button', { name: t('active.saveSet') }));
}

describe('opening the set form', () => {
  test('on a touch screen the form takes the focus, so no keyboard opens', async () => {
    const form = await pick(workout(390));
    await waitFor(() => expect(document.activeElement).toBe(form));
  });

  test('with a mouse the first field takes the focus', async () => {
    const form = await pick(workout(1280));
    await waitFor(() => expect(document.activeElement).toBe(within(form).getAllByRole('textbox')[0]));
  });
});

describe.each(WIDTHS)('active workout at %i px', (width) => {
  test('the session date is shown in a closed row that opens onto the field', async () => {
    const view = workout(width);
    const summary = (await screen.findByText(t('active.date'), { selector: 'span' })).closest('summary') as HTMLElement;
    const details = summary.parentElement as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(summary.textContent).toMatch(/8 dec/);
    await view.user.click(summary);
    expect(details.open).toBe(true);
    expect(within(details).getByLabelText(t('active.date'))).toBeTruthy();
  });

  test('the picker opens on its search and marks an exercise already in the workout', async () => {
    const view = workout(width);
    await pick(view);
    await saveSet(view);
    await view.user.click(screen.getByRole('button', { name: t('active.addExercise') }));
    const picker = await screen.findByRole('dialog', { name: t('picker.title') });
    await waitFor(() =>
      expect(document.activeElement).toBe(within(picker).getByRole('textbox', { name: t('picker.search') })),
    );
    const row = within(picker)
      .getByRole('button', { name: new RegExp(NAME) })
      .closest('li') as HTMLElement;
    expect(row.textContent).toContain(t('exercise.inWorkout'));
  });

  test('the picker shows ten exercises, then the rest on "Arată mai multe"', async () => {
    const view = workout(width);
    for (let i = 1; i <= 11; i += 1) view.strength.seedExercise(`Zz exercițiu ${i}`);
    await view.user.click(await screen.findByRole('button', { name: t('active.addExercise') }));
    const picker = await screen.findByRole('dialog', { name: t('picker.title') });
    const rows = () => within(picker).queryAllByRole('button', { name: /Zz exercițiu|Genuflexiuni/ });
    await waitFor(() => expect(rows()).toHaveLength(10));
    await view.user.click(within(picker).getByRole('button', { name: t('action.showMore') }));
    expect(rows()).toHaveLength(12);
  });

  test('a set pause is written on the exercise', async () => {
    const view = workout(width);
    await pick(view);
    await view.user.click(
      screen.getByRole('button', { name: t('a11y.itemAction', { action: t('exercise.pause'), item: NAME }) }),
    );
    const dialog = await screen.findByRole('dialog', { name: t('timer.title', { exercise: NAME }) });
    await view.user.click(within(dialog).getByRole('checkbox', { name: t('timer.enable') }));
    await view.user.type(within(dialog).getByRole('textbox', { name: t('timer.minutes') }), '2');
    await view.user.click(within(dialog).getByRole('button', { name: t('action.save') }));
    const pause = t('timer.running', { time: '02:00' });
    expect(
      await screen.findByRole('button', { name: t('a11y.itemAction', { action: pause, item: NAME }) }),
    ).toBeTruthy();
  });
});

describe.each(WIDTHS)('activity sheet at %i px', (width) => {
  const open = async () => {
    const view = renderStrength({ route: '/antrenamente/activitate', width, strength: fakeStrength() });
    await view.user.click(await screen.findByRole('button', { name: tActivity('activity.add') }));
    const sheet = await screen.findByRole('dialog', { name: tActivity('activity.form.newTitle') });
    return { ...view, sheet };
  };

  test('the type takes the focus, the date closes the form and one button is solid', async () => {
    const { sheet } = await open();
    const kind = within(sheet).getByRole('textbox', { name: tActivity('activity.field.kind') });
    await waitFor(() => expect(document.activeElement).toBe(kind));
    const note = within(sheet).getByRole('textbox', { name: tActivity('activity.field.note') });
    const date = within(sheet).getByLabelText(tActivity('activity.field.date'));
    expect(note.compareDocumentPosition(date) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const add = screen.getByRole('button', { name: tActivity('activity.add') });
    expect(add.className).toContain('btn--secondary');
  });

  test('closing with input typed asks first; without input it just closes', async () => {
    const { user, sheet } = await open();
    await user.type(within(sheet).getByRole('textbox', { name: tActivity('activity.field.kind') }), 'Mers');
    await user.click(within(sheet).getByRole('button', { name: t('action.close') }));
    const question = await screen.findByRole('alertdialog');
    expect(question).toBeTruthy();
    expect(screen.getByRole('dialog', { name: tActivity('activity.form.newTitle') })).toBeTruthy();
  });
});

const sessionsOf = (strength: FakeStrength, count: number) => {
  const bench = strength.seedExercise('Împins la piept');
  for (let i = 1; i <= count; i += 1) {
    strength.seedSession({
      date: `2026-11-${String(i).padStart(2, '0')}`,
      sets: [
        { exercise: bench, load: '60', unit: 'kg', reps: 5 },
        { exercise: bench, load: '140', unit: 'lb', reps: 3 },
      ],
    });
  }
  return bench;
};

describe.each(WIDTHS)('history of workouts at %i px', (width) => {
  test('ten rows, each with its weekday and heaviest set, then the rest', async () => {
    const strength = fakeStrength();
    sessionsOf(strength, 12);
    const { user } = renderStrength({ route: '/antrenamente', width, strength });
    const history = await screen.findByRole('region', { name: t('workouts.history') });
    const rows = () => within(history).queryAllByRole('link');
    await waitFor(() => expect(rows()).toHaveLength(10));
    // 140 lb is heavier than 60 kg, and is written as stored.
    expect(rows()[0]?.textContent).toContain(t('workouts.topLoad', { load: '140 lb' }));
    // 12 Nov 2026 is a Thursday.
    expect(rows()[0]?.textContent).toContain(`${t('schedule.weekday.4')}, 12 nov.`);
    await user.click(within(history).getByRole('button', { name: t('workouts.loadMore') }));
    await waitFor(() => expect(rows()).toHaveLength(12));
  });

  test('each date is written once, above its sets, and the estimate model once', async () => {
    const strength = fakeStrength();
    const bench = sessionsOf(strength, 2);
    renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    const card = (await screen.findByRole('heading', { level: 2, name: t('exerciseHistory.sets') }))
      .parentElement as HTMLElement;
    expect(within(card).getAllByRole('link', { name: /nov/ })).toHaveLength(2);
    expect(within(card).getAllByText(t('exerciseHistory.estimate', { model: 'Epley', version: 'v1' }))).toHaveLength(1);
    expect(within(card).getAllByText(t('exerciseHistory.estimateShort')).length).toBeGreaterThan(1);
  });

  test('the progress table waits closed and the graph writes its highest and lowest load', async () => {
    const strength = fakeStrength();
    const bench = strength.seedExercise('Împins la piept');
    strength.seedSession({ date: '2026-12-01', sets: [{ exercise: bench, load: '80', unit: 'kg', reps: 5 }] });
    strength.seedSession({ date: '2026-12-07', sets: [{ exercise: bench, load: '85', unit: 'kg', reps: 3 }] });
    const { user } = renderStrength({ route: `/antrenamente/exercitiu/${bench.id}`, width, strength });
    const summary = await screen.findByText(t('exerciseHistory.progressTable'));
    const details = summary.closest('details') as HTMLDetailsElement;
    expect(details.open).toBe(false);
    const graph = details.closest('section') as HTMLElement;
    expect(
      within(graph)
        .getAllByText(/^\d+$/, { selector: 'text' })
        .map((n) => n.textContent),
    ).toEqual(['85', '80']);
    await user.click(summary);
    expect(details.open).toBe(true);
  });
});

describe.each(WIDTHS)('training week at %i px', (width) => {
  test('the week steps by its arrows and "Săptămâna aceasta" shows only elsewhere', async () => {
    schedule.readWeekSchedule.mockImplementation(async (weekStart: string) =>
      ok({ weekStart, days: [], overrides: [] }),
    );
    const { user } = renderStrength({ route: '/antrenamente/program', width, strength: fakeStrength() });
    const row = await screen.findByRole('button', { name: /^Luni / });
    expect(row.textContent).toContain(t('schedule.dayType.unset'));
    expect(screen.queryByRole('button', { name: t('schedule.weekNow') })).toBeNull();
    await user.click(screen.getByRole('button', { name: t('schedule.weekNext') }));
    await waitFor(() => expect(schedule.readWeekSchedule).toHaveBeenLastCalledWith('2026-12-14'));
    await user.click(screen.getByRole('button', { name: t('schedule.weekNow') }));
    await waitFor(() => expect(schedule.readWeekSchedule).toHaveBeenLastCalledWith('2026-12-07'));
    await user.click(screen.getByRole('button', { name: t('schedule.weekPrev') }));
    await waitFor(() => expect(schedule.readWeekSchedule).toHaveBeenLastCalledWith('2026-11-30'));
  });

  test('a failed week read is said on the page', async () => {
    schedule.readWeekSchedule.mockImplementation(async () => err({ kind: 'offline' }));
    renderStrength({ route: '/antrenamente/program', width, strength: fakeStrength() });
    expect(await screen.findByText(t('schedule.loadFailed'))).toBeTruthy();
    cleanup();
  });
});

describe.each(WIDTHS)('plate calculator at %i px', (width) => {
  test('a refusal is written on the field it is about, which takes the focus', async () => {
    const view = workout(width);
    await pick(view);
    await view.user.click(screen.getByRole('button', { name: t('active.plates') }));
    const dialog = await screen.findByRole('dialog', { name: t('plates.title') });
    await view.user.click(within(dialog).getByRole('radio', { name: 'kg' }));
    await view.user.click(within(dialog).getByRole('button', { name: t('plates.calculate') }));
    const bar = within(dialog).getByRole('textbox', { name: t('plates.bar') });
    await waitFor(() => expect(bar.getAttribute('aria-invalid')).toBe('true'));
    expect(within(dialog).getByText(t('plates.barRequired'))).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(bar));
  });
});

describe('around the history', () => {
  test('the import offer follows the history, and an exercise without a set offers no superset', async () => {
    const strength = fakeStrength();
    sessionsOf(strength, 1);
    renderStrength({ route: '/antrenamente', width: 390, strength });
    const offer = await screen.findByText(t('workouts.importOffer'));
    const history = screen.getByRole('region', { name: t('workouts.history') });
    expect(history.compareDocumentPosition(offer) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole('link', { name: t('workouts.import') })).toBeTruthy();

    await resetStrength();
    vi.stubGlobal('__FEATURE_F_046__', true);
    const view = workout(390);
    view.strength.draft = addSet(view.strength.draft as WorkoutDraft, {
      id: 'eeeeeeee-0000-4000-8000-000000000101' as Uuid,
      exerciseId: view.strength.seedExercise('Ramat cu bara').id,
      exerciseName: 'Ramat cu bara',
      loadValue: '30' as Decimal,
      loadUnit: 'kg',
      reps: 8,
      savedAt: '2026-12-08T08:05:00.000Z' as Instant,
    });
    await pick(view);
    await view.user.click(screen.getByRole('button', { name: t('exercise.menu', { exercise: NAME }) }));
    expect(screen.queryByRole('menuitem', { name: /Ramat cu bara/ })).toBeNull();
  });
});
