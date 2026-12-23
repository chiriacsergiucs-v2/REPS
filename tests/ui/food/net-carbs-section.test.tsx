// NetCarbsSection on SCR-011 (Task 305, PF-021; C-FO-51 read, C-FO-40 save): the switch saves through
// `food_set_settings`, is still set after a reload, and with it on an unknown fibre shows "necunoscut", never a number.
// Rendered directly with an in-memory `FoodSettingsData` that keeps the row like the server and records every call.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import type { FoodSettings, FoodSettingsData } from '@reps/domain-food';
import { NetCarbsSection } from '../../../apps/web/src/domains/food/ui/NetCarbsSection.tsx';
import type { FoodContext, FoodNav } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';
import type { OperationId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate, IanaZone, Instant } from '@reps/shared/time';
import { fakeFood, OWNER } from '../../find-it/fakes/food.ts';

const DATE = '2026-12-08' as CivilDate;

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

function context(online = true): FoodContext {
  return {
    data: fakeFood(),
    accountId: OWNER,
    nav,
    today: DATE,
    zone: 'Europe/Bucharest' as IanaZone,
    online,
    now: () => '2026-12-08T10:00:00.000Z' as Instant,
  };
}

type Server = FoodSettingsData & {
  row: FoodSettings | null;
  saves: { value: boolean; operationId: OperationId }[];
  fail: boolean;
};

/** The `food_settings` row as the server holds it: no row reads as off, revision 0. */
function serverSettings(): Server {
  const server: Server = {
    row: null,
    saves: [],
    fail: false,
    async getSettings() {
      return ok(server.row ?? { netCarbsMode: false, revision: 0 });
    },
    async setNetCarbsMode(value, opts) {
      server.saves.push({ value, operationId: opts.operationId });
      if (server.fail) return err({ kind: 'offline' });
      server.row = { netCarbsMode: value, revision: (server.row?.revision ?? 0) + 1 };
      return ok(server.row);
    },
  };
  return server;
}

function entries(...rows: { carb: string | null; fibre: string | null }[]) {
  const food = fakeFood();
  return rows.map((r) =>
    food.seed({
      journalDate: DATE,
      energyValue: '200',
      carbohydratePerBasis: r.carb as Decimal | null,
      fibrePerBasis: r.fibre as Decimal | null,
    }),
  );
}

const toggle = () => screen.findByRole('checkbox', { name: t('food.netCarbs.toggle') });

describe('Task 305 NetCarbsSection', () => {
  test('T-194 the toggle is off by default, saves through food_set_settings and is still set after a reload', async () => {
    const settings = serverSettings();
    const ctx = context();
    const rows = entries({ carb: '30', fibre: '5' });
    const first = render(<NetCarbsSection {...ctx} date={DATE} entries={rows} settings={settings} />);
    const box = await toggle();
    expect(box).toHaveProperty('checked', false);
    expect(screen.queryByText(/Carbohidrați neți/)).toBeNull();
    await userEvent.click(box);
    await waitFor(() => expect(settings.saves).toHaveLength(1));
    expect(settings.saves[0]?.value).toBe(true);
    expect(settings.row).toEqual({ netCarbsMode: true, revision: 1 });
    expect(await screen.findByText(t('food.netCarbs.label', { value: '25 g' }))).toBeTruthy();
    first.unmount();

    render(<NetCarbsSection {...ctx} date={DATE} entries={rows} settings={settings} />);
    await waitFor(async () => expect(await toggle()).toHaveProperty('checked', true));
    expect(screen.getByText(t('food.netCarbs.label', { value: '25 g' }))).toBeTruthy();
    expect(settings.saves).toHaveLength(1);
  });

  test('T-195 switching it off again saves false and hides the net line', async () => {
    const settings = serverSettings();
    settings.row = { netCarbsMode: true, revision: 3 };
    render(
      <NetCarbsSection {...context()} date={DATE} entries={entries({ carb: '30', fibre: '5' })} settings={settings} />,
    );
    await waitFor(async () => expect(await toggle()).toHaveProperty('checked', true));
    await userEvent.click(await toggle());
    await waitFor(() => expect(settings.row).toEqual({ netCarbsMode: false, revision: 4 }));
    await waitFor(() => expect(screen.queryByText(/Carbohidrați neți/)).toBeNull());
    expect(await toggle()).toHaveProperty('checked', false);
  });

  test('T-196 with it on and an unknown fibre the day shows "necunoscut", never a number', async () => {
    const settings = serverSettings();
    settings.row = { netCarbsMode: true, revision: 1 };
    render(
      <NetCarbsSection {...context()} date={DATE} entries={entries({ carb: '30', fibre: null })} settings={settings} />,
    );
    expect(await screen.findByText(t('food.netCarbs.label', { value: t('food.report.unknown') }))).toBeTruthy();
    expect(screen.queryByText(/\d+ g/)).toBeNull();
  });

  test('T-196 known and unknown entries: the known sum is shown with the count of entries without a value', async () => {
    const settings = serverSettings();
    settings.row = { netCarbsMode: true, revision: 1 };
    render(
      <NetCarbsSection
        {...context()}
        date={DATE}
        entries={entries({ carb: '30', fibre: '5' }, { carb: '12', fibre: null })}
        settings={settings}
      />,
    );
    expect(
      await screen.findByText(`${t('food.netCarbs.label', { value: '25 g' })} · ${t('food.nutrient.withoutOne')}`),
    ).toBeTruthy();
  });

  test('T-216 fibre above carbohydrate shows the typed error message, not a clamped number', async () => {
    const settings = serverSettings();
    settings.row = { netCarbsMode: true, revision: 1 };
    render(
      <NetCarbsSection {...context()} date={DATE} entries={entries({ carb: '3', fibre: '5' })} settings={settings} />,
    );
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.netCarbs.negative'));
    expect(screen.queryByText(/Carbohidrați neți/)).toBeNull();
  });

  test('a day with no entries shows no number even with it on', async () => {
    const settings = serverSettings();
    settings.row = { netCarbsMode: true, revision: 1 };
    render(<NetCarbsSection {...context()} date={DATE} entries={[]} settings={settings} />);
    await waitFor(async () => expect(await toggle()).toHaveProperty('checked', true));
    expect(screen.queryByText(/Carbohidrați neți/)).toBeNull();
  });

  test('a failed save says so and the switch stays as it was; offline sends nothing', async () => {
    const settings = serverSettings();
    settings.fail = true;
    const rows = entries({ carb: '30', fibre: '5' });
    const online = render(<NetCarbsSection {...context()} date={DATE} entries={rows} settings={settings} />);
    await userEvent.click(await toggle());
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    expect(await toggle()).toHaveProperty('checked', false);
    online.unmount();

    const calls = settings.saves.length;
    render(<NetCarbsSection {...context(false)} date={DATE} entries={rows} settings={settings} />);
    await userEvent.click(await toggle());
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.offlineWrite'));
    expect(settings.saves).toHaveLength(calls);
  });
});
