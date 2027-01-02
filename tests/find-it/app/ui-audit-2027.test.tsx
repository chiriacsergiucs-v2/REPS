// UI audit 2027-01-01 (docs/design-system/watercolor-rules.md): one back control per screen that returns where the
// person came from; long lists show ten rows and "Arată mai multe"; meal ideas open their recipe; a recipe filter
// browses without a word; the workout actions stay in one bar with the exercise's pause; the activity form is a sheet.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tRecipe } from '@reps/i18n/food-recipe';
import type { LibraryRecipe, MealIdeasResult } from '@reps/domain-food';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { foodLibrary, mealIdeasReads } from '@reps/domain-food';
import { newDraft } from '@reps/domain-strength';
import { tActivity } from '../../../packages/i18n/src/ro-activity.ts';
import { href } from '../../../apps/web/src/app/router.tsx';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, ZONE } from '../strength/strength-render.tsx';
import '../modules/all.ts';
import '../modules/strength.ts';

afterEach(async () => {
  vi.restoreAllMocks();
  await resetStrength();
});

const DAY = '2026-12-08';
const back = () => screen.queryAllByRole('button', { name: t('action.back') });

function withGoal() {
  const food = fakeFood();
  food.goals.push({
    id: 'g1' as Uuid,
    clientId: OWNER,
    setBy: OWNER,
    energy: { value: '2000' as Decimal, unit: 'kcal' },
    proteinG: null,
    fatG: null,
    carbohydrateG: null,
    effectiveFrom: '2026-12-01' as never,
    revision: 1,
  });
  return food;
}

const ideas = (count: number): MealIdeasResult =>
  ({
    journalDate: DAY as never,
    energyUnit: 'kcal',
    remaining: '650' as Decimal,
    otherUnitRecipes: 0,
    kind: 'ideas',
    ideas: Array.from({ length: count }, (_, i) => ({
      id: `cccccccc-3333-4000-8000-${String(i).padStart(12, '0')}` as Uuid,
      title: `Zz fel ${i + 1}`,
      portions: 2,
      energyPerPortion: '100' as Decimal,
      energyUnit: 'kcal' as const,
      steps: [],
      ingredients: [],
      cookMinutes: null,
      costLevel: null,
    })),
  }) as unknown as MealIdeasResult;

function runningWorkout() {
  const strength = fakeStrength();
  const squat = strength.seedExercise('Genuflexiuni');
  strength.draft = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: ZONE,
  });
  return { strength, squat };
}

describe.each(WIDTHS)('one back control at %i px', (width) => {
  test.each([
    '/antrenamente/activ',
    '/antrenamente/activitate',
    '/antrenamente/calendar',
    '/mancare/obiective',
    `/mancare/idei?data=${DAY}`,
    '/mancare/retete',
    '/cont/export',
    '/confidentialitate',
  ])('%s draws one "Înapoi"', async (route) => {
    const { strength } = runningWorkout();
    renderStrength({ route, width, strength, data: { food: fakeFood() } });
    await screen.findByRole('heading', { level: 1 });
    await waitFor(() => expect(back()).toHaveLength(1));
  });

  test('"Înapoi" returns to the screen the person came from, not to the fixed parent', async () => {
    const { user } = renderApp({
      route: `/mancare/idei?data=${DAY}`,
      width,
      account: CLIENT,
      data: { food: fakeFood() },
    });
    await user.click(await screen.findByRole('link', { name: t('food.goals.link') }));
    await waitFor(() => expect(window.location.pathname).toBe(href('/mancare/obiective')));
    await user.click(await screen.findByRole('button', { name: t('action.back') }));
    await waitFor(() => expect(window.location.pathname).toBe(href('/mancare/idei')));
  });

  test('on a direct load "Înapoi" replaces the entry with the parent', async () => {
    const { user } = renderApp({ route: '/mancare/obiective', width, account: CLIENT, data: { food: fakeFood() } });
    const button = await screen.findByRole('button', { name: t('action.back') });
    const entries = window.history.length;
    await user.click(button);
    await waitFor(() => expect(window.location.pathname).toBe(href(`/mancare/${DAY}`)));
    expect(window.history.length).toBe(entries);
  });
});

describe.each(WIDTHS)('long lists at %i px', (width) => {
  test('meal ideas show ten rows, each opening its recipe, then the rest on "Arată mai multe"', async () => {
    vi.spyOn(mealIdeasReads, 'getMealIdeas').mockImplementation(async () => ok(ideas(12)));
    const { user } = renderApp({
      route: `/mancare/idei?data=${DAY}`,
      width,
      account: CLIENT,
      data: { food: withGoal() },
    });
    const rows = () => screen.queryAllByRole('link', { name: /Zz fel / });
    await waitFor(() => expect(rows()).toHaveLength(10));
    expect(rows()[0]?.getAttribute('href')).toContain('cccccccc-3333-4000-8000-000000000000');
    await user.click(screen.getByRole('button', { name: t('action.showMore') }));
    expect(rows()).toHaveLength(12);
    expect(screen.queryByRole('button', { name: t('action.showMore') })).toBeNull();
    expect(screen.queryByText(t('food.ideas.capped', { n: '50' }))).toBeNull();
  });

  test('fifty ideas say that the list is cut there', async () => {
    vi.spyOn(mealIdeasReads, 'getMealIdeas').mockImplementation(async () => ok(ideas(50)));
    renderApp({ route: `/mancare/idei?data=${DAY}`, width, account: CLIENT, data: { food: withGoal() } });
    expect(await screen.findByText(t('food.ideas.capped', { n: '50' }))).toBeTruthy();
  });

  test('a recipe filter browses with no word typed', async () => {
    const search = vi.spyOn(foodLibrary, 'search').mockImplementation(async () => ok([] as LibraryRecipe[]));
    const { user } = renderApp({ route: '/mancare/retete', width, account: CLIENT });
    expect(await screen.findByText(tRecipe('food.library.prompt'))).toBeTruthy();
    expect(search).not.toHaveBeenCalled();
    await user.click(screen.getByRole('radio', { name: tRecipe('food.filter.under15') }));
    await waitFor(() => expect(search).toHaveBeenLastCalledWith({ query: '', maxCookMinutes: 15 }));
  });
});

describe.each(WIDTHS)('workout actions at %i px', (width) => {
  test('a set is saved in the logger, finishing is in the header, and the exercise shows its pause', async () => {
    const { strength } = runningWorkout();
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    await user.click(await screen.findByRole('button', { name: t('active.addExercise') }));
    await user.click(await screen.findByRole('button', { name: /Genuflexiuni/ }));
    const save = await screen.findByRole('button', { name: t('active.saveSet') });
    expect(save.closest('.strength__form')).not.toBeNull();
    const head = screen.getByRole('heading', { level: 1 }).closest('.strength__head') as HTMLElement;
    // Without a set there is nothing to finish in the header.
    expect(within(head).queryByRole('button', { name: t('active.finish') })).toBeNull();
    await user.type(screen.getByRole('textbox', { name: t('set.load') }), '60');
    await user.type(screen.getByRole('textbox', { name: t('set.reps') }), '5');
    await user.click(screen.getByRole('radio', { name: 'kg' }));
    await user.click(save);
    await waitFor(() => expect(within(head).getByRole('button', { name: t('active.finish') })).toBeTruthy());
    await user.click(
      screen.getByRole('button', {
        name: t('a11y.itemAction', { action: t('exercise.pause'), item: 'Genuflexiuni' }),
      }),
    );
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  test('the activity form opens inline and saves from its own button', async () => {
    const { user } = renderStrength({ route: '/antrenamente/activitate', width, strength: fakeStrength() });
    await user.click(await screen.findByRole('button', { name: tActivity('activity.add') }));
    const sheet = await screen.findByRole('form', { name: tActivity('activity.form.newTitle') });
    expect(within(sheet).getByLabelText(tActivity('activity.field.kind'))).toBeTruthy();
    expect(within(sheet).getByRole('button', { name: t('action.save') })).toBeTruthy();
  });
});
