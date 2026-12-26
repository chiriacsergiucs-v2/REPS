// GoalProgress ring beside the goal line of SCR-011 (Task 695, F-093): the fraction is logged energy over the goal and a
// trainer goal uses the exercise tone, the person's own goal the move tone. The goal progress lives on SCR-011 only (it
// is not on SCR-010's food summary). Rendered directly with the in-memory food fake; no network.
import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { GoalProgress } from '../../../apps/web/src/domains/food/index.ts';
import type { DayTotals, FoodGoal } from '../../../apps/web/src/domains/food/index.ts';
import type { FoodNav } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import { fakeFood, OWNER } from '../../find-it/fakes/food.ts';

const CIRCUMFERENCE = 2 * Math.PI * 45;
const DATE = '2026-12-08' as CivilDate;
const TRAINER = '00000000-0000-4000-8000-0000000000a1' as AccountId;

const nav: FoodNav = {
  day: (d) => `/mancare/${d}`,
  entry: (id) => `/mancare/intrare/${id}`,
  edit: (id) => `/mancare/intrare/${id}/editeaza`,
  add: () => '/mancare/adauga',
  energy: () => '/mancare/energie',
  search: () => '',
  scan: () => '',
  meals: () => '/mancare/mese',
  routines: () => '/mancare/rutine',
  goals: () => '/mancare/obiective',
  href: (path) => path,
  go: () => undefined,
  back: () => undefined,
};

const goal = (id: string, setBy: AccountId, value: string): FoodGoal => ({
  id: id as Uuid,
  clientId: OWNER,
  setBy,
  energy: { value: value as Decimal, unit: 'kcal' },
  proteinG: null,
  fatG: null,
  carbohydrateG: null,
  effectiveFrom: '2026-12-01' as CivilDate,
  revision: 1,
});

const totals = (kcal: string): DayTotals => ({
  journalDate: DATE,
  lines: [{ unit: 'kcal', totalUnrounded: kcal as Decimal, entryCount: 1 }],
});

function renderProgress(goals: FoodGoal[], dayTotals: DayTotals | null) {
  const food = fakeFood();
  food.goals.push(...goals);
  return render(
    <GoalProgress
      data={food}
      accountId={OWNER}
      nav={nav}
      today={DATE}
      zone={'Europe/Bucharest' as IanaZone}
      online
      now={() => '2026-12-08T10:00:00.000Z' as Instant}
      date={DATE}
      totals={dayTotals}
      reloadKey={0}
    />,
  );
}

/** The goal block reads "<logged> din <goal>": the numeral and its caption in one paragraph. */
const block = (logged: string, goalText: string) => (_: string, element: Element | null) =>
  element?.tagName === 'P' && element.textContent === `${logged} ${t('food.progress.of', { goal: goalText })}`;

const offsets = (container: HTMLElement) =>
  [...container.querySelectorAll('svg.ring')].map((ring) => ({
    tone: [...ring.classList].find((c) => c.startsWith('ring--')),
    offset: Number((ring as SVGElement).style.getPropertyValue('--ring-offset')),
  }));

describe('GoalProgress ring', () => {
  test('the fraction is logged over goal: 500 of 2.000 kcal draws a quarter of the ring, in the move tone', async () => {
    const { container } = renderProgress([goal('00000000-0000-4000-8000-0000000000f1', OWNER, '2000')], totals('500'));
    expect(await screen.findByText(block('500', '2.000 kcal'))).toBeTruthy();
    const rings = offsets(container);
    expect(rings).toHaveLength(1);
    expect(rings[0]?.tone).toBe('ring--move');
    expect(rings[0]?.offset).toBeCloseTo(CIRCUMFERENCE * 0.75, 6);
  });

  test('a trainer goal is labelled and uses the exercise tone; both goals give two rings', async () => {
    const { container } = renderProgress(
      [
        goal('00000000-0000-4000-8000-0000000000f1', OWNER, '2000'),
        goal('00000000-0000-4000-8000-0000000000f2', TRAINER, '1000'),
      ],
      totals('500'),
    );
    expect(await screen.findByText(t('food.goals.trainerLabel'))).toBeTruthy();
    const rings = offsets(container);
    expect(rings.map((r) => r.tone)).toEqual(['ring--move', 'ring--exercise']);
    expect(rings[1]?.offset).toBeCloseTo(CIRCUMFERENCE * 0.5, 6);
  });

  test('a day above its goal draws a full ring while the text keeps the real figure', async () => {
    const { container } = renderProgress([goal('00000000-0000-4000-8000-0000000000f1', OWNER, '1000')], totals('1500'));
    expect(await screen.findByText(block('1.500', '1.000 kcal'))).toBeTruthy();
    expect(offsets(container)[0]?.offset).toBeCloseTo(0, 6);
  });

  test('0 kcal logged draws an empty ring; a kJ-only day shows no goal line and no ring (nothing is converted)', async () => {
    const goals = [goal('00000000-0000-4000-8000-0000000000f1', OWNER, '2000')];
    const first = renderProgress(goals, totals('0'));
    await screen.findByRole('link', { name: t('food.goals.link') });
    expect(offsets(first.container)[0]?.offset).toBeCloseTo(CIRCUMFERENCE, 6);
    first.unmount();
    const kj: DayTotals = {
      journalDate: DATE,
      lines: [{ unit: 'kJ', totalUnrounded: '600' as Decimal, entryCount: 1 }],
    };
    const second = renderProgress(goals, kj);
    await screen.findByRole('link', { name: t('food.goals.link') });
    expect(offsets(second.container)).toHaveLength(0);
    expect(screen.queryByText(/din 2\.000 kcal/)).toBeNull();
  });
});
