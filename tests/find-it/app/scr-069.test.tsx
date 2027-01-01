// SCR-069 Trainer home (F-098, ADR-033, Tasks 761 and 762; RT-45 `/conexiuni/panou`; screens.md) at 390 and 1280 px with
// the in-memory consent, identity, coaching and trainer-read fakes. UIAC-SCR069-01: "Panou antrenor" is the heading and
// the client-home widgets are not shown (AC-F098-11). UI-D01: opened by URL with no client the layout loads, My clients
// shows "Nu ai încă clienți conectați." and makes no client read. UIAC-SCR069-02: a pinned widget whose connection ended or
// whose category is no longer shared is dropped before any client read and "Am scos un widget" is shown with no client
// text (AC-F098-12); with the connections unreadable the stored layout is not applied, no client read is made and a save
// answers with the stored layout. UIAC-SCR069-03: "Mută sus" is announced and focus stays on the toolbar. Adding a
// pinned widget opens the client chooser first, lists only the clients that share the category and stores only
// `{ relationshipId }` (AC-F098-12). The route is absent while F-098 is off: tests/ui/app/feature-routes-off.test.ts.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { DashboardLayout, WidgetPlacement } from '@reps/shared/dashboard';
import type { AccountId } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import type { DashboardLayoutRecord } from '../../../apps/web/src/domains/identity/index.ts';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { fakeFood } from '../fakes/food.ts';
import { fakeIdentity, type FakeIdentity } from '../fakes/identity.ts';
import { connection } from '../fakes/consent.ts';
import { expectHeadingOutline, WIDTHS } from '../setup.tsx';
import {
  ANA,
  LABEL,
  renderTrainer,
  resetCoaching,
  revoke,
  TRAINER,
  trainerWorld,
  type Trainer,
} from '../coaching/coaching-render.tsx';
import '../modules/coaching.ts';
import '../modules/consent.ts';
import '../modules/coaching.ts';

afterEach(async () => {
  await resetCoaching();
  await closeDeviceStore();
});

const ROUTE = '/conexiuni/panou';
const MY_CLIENTS = t('conn.myClients');
const PENDING = tWidgets('trainerWidgets.pending.title');
const PINNED = tWidgets('trainerWidgets.pinned.title');
const FOOD_WIDGET = tWidgets('trainerWidgets.food.title');
const action = (name: string, widget: string) => tWidgets('dashboard.action', { action: name, widget });

const placement = (
  type: string,
  size: WidgetPlacement['size'],
  config: Record<string, string> = {},
): WidgetPlacement => ({
  id: config.relationshipId ? `${type}-${config.relationshipId.slice(-8)}` : type,
  type,
  size,
  config,
});
const record = (revision: number, ...widgets: WidgetPlacement[]): DashboardLayoutRecord => ({
  surface: 'trainer_home',
  layout: { version: 1, surface: 'trainer_home', widgets } satisfies DashboardLayout,
  revision,
  updatedAt: '2026-12-08T09:00:00.000Z' as Instant,
});
const open = (world: Trainer, identity: FakeIdentity, width: (typeof WIDTHS)[number], food = fakeFood()) =>
  renderTrainer(world, { route: ROUTE, width, data: { identity, food } });
const order = () =>
  screen.getAllByRole('region').map((section) => within(section).getByRole('heading', { level: 2 }).textContent);

describe.each(WIDTHS)('SCR-069 trainer home at %i px', (width) => {
  test('UIAC-SCR069-01 AC-F098-11 with one accepted client "Panou antrenor" is the heading and the client-home widgets are absent', async () => {
    const world = trainerWorld();
    const food = fakeFood();
    open(world, fakeIdentity(), width, food);
    expect(await screen.findByRole('heading', { level: 1, name: tWidgets('trainerHome.title') })).toBeTruthy();
    expect(await screen.findByRole('link', { name: new RegExp(LABEL) })).toBeTruthy();
    expect(screen.getByRole('region', { name: MY_CLIENTS })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t('journal.food.heading') })).toBeNull();
    expect(screen.queryByRole('heading', { name: t('journal.workout.heading') })).toBeNull();
    expect(food.calls).toEqual([]);
    expectHeadingOutline();
  });

  test('UI-D01 by URL with no client relationship the layout loads, My clients shows noClients and "Invită un client", and no client read is made', async () => {
    const world = trainerWorld();
    world.consent.connections.length = 0;
    open(world, fakeIdentity(), width);
    expect(await screen.findByRole('heading', { level: 1, name: tWidgets('trainerHome.title') })).toBeTruthy();
    const clients = await screen.findByRole('region', { name: MY_CLIENTS });
    expect(within(clients).getByText(t('conn.noClients'))).toBeTruthy();
    expect(within(clients).getByRole('link', { name: t('conn.invite') })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(world.reads.calls).toEqual([]);
    expect(world.coaching.calls).toEqual([]);
    expect(new Set(world.consent.calls.map((c) => c.name))).toEqual(
      new Set(['listMyConnections', 'listPendingInvitations']),
    );
  });

  test('UIAC-SCR069-02 AC-F098-12 a pinned widget whose connection ended is dropped before any client read, with the status and no client text', async () => {
    const world = trainerWorld();
    const identity = fakeIdentity();
    const pair = world.pair.relationshipId;
    identity.layouts.trainer_home = record(
      2,
      placement('my_clients', 'L'),
      placement('pinned_client', 'S', { relationshipId: pair }),
      placement('client_food_today', 'M', { relationshipId: pair }),
    );
    world.consent.connections.length = 0; // A ended the connection
    open(world, identity, width);
    expect(await screen.findByText(tWidgets('trainerHome.pinnedGone'))).toBeTruthy();
    expect(order()).toEqual([MY_CLIENTS]);
    expect(screen.queryByRole('region', { name: PINNED })).toBeNull();
    expect(document.body.textContent ?? '').not.toMatch(new RegExp(`${LABEL}|${ANA.email}|Iaurt|Gustare|Ramat`));
    expect(world.reads.calls).toEqual([]);
    expect(world.consent.calls.map((c) => c.name)).not.toContain('getConnection');
    // Reconcile is not a save: the stored layout is untouched.
    expect(identity.layoutSaves).toEqual([]);
  });

  test('UIAC-SCR069-02 a pinned widget whose category is no longer shared is dropped; one that still is stays', async () => {
    const world = trainerWorld();
    const identity = fakeIdentity();
    const pair = world.pair.relationshipId;
    identity.layouts.trainer_home = record(
      2,
      placement('my_clients', 'L'),
      placement('pinned_client', 'S', { relationshipId: pair }),
      placement('client_food_today', 'M', { relationshipId: pair }),
    );
    revoke(world, 'nutrition');
    open(world, identity, width);
    expect(await screen.findByText(tWidgets('trainerHome.pinnedGone'))).toBeTruthy();
    // Nutrition is gone, so the food widget is dropped before it reads; the pinned client (no category) stays.
    expect(order()).toEqual([MY_CLIENTS, PINNED]);
    const pinned = screen.getByRole('region', { name: PINNED });
    expect(await within(pinned).findByRole('link', { name: new RegExp(LABEL) })).toBeTruthy();
    expect(world.reads.calls.map((c) => c.name)).not.toContain('getClientFoodDay');
    expect(screen.queryByText(/Iaurt|Gustare/)).toBeNull();
  });

  test('AC-F098-12 with every category still shared the pinned food widget shows the client entries by name', async () => {
    const world = trainerWorld();
    const identity = fakeIdentity();
    identity.layouts.trainer_home = record(
      2,
      placement('my_clients', 'L'),
      placement('client_food_today', 'M', { relationshipId: world.pair.relationshipId }),
    );
    open(world, identity, width);
    expect(await screen.findByText('Iaurt natural')).toBeTruthy();
    expect(screen.queryByText(tWidgets('trainerHome.pinnedGone'))).toBeNull();
  });

  test('connections unreadable: the stored layout is not applied, no client read is made and a save answers with the stored layout', async () => {
    const world = trainerWorld();
    const identity = fakeIdentity();
    const stored = record(
      3,
      placement('pinned_client', 'S', { relationshipId: world.pair.relationshipId }),
      placement('my_clients', 'L'),
    );
    identity.layouts.trainer_home = stored;
    world.consent.offline = true;
    const { user } = open(world, identity, width);
    await waitFor(() => expect(identity.calls).toContain('getDashboardLayout'));
    await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await user.click(await screen.findByRole('button', { name: tWidgets('dashboard.done') }));
    expect(await screen.findByText(tWidgets('dashboard.conflict'))).toBeTruthy();
    // The save went out with an unknown base revision and so could not overwrite the stored layout.
    expect(identity.layoutSaves).toEqual([{ surface: 'trainer_home', baseRevision: null }]);
    expect(identity.layouts.trainer_home).toEqual(stored);
    expect(world.reads.calls).toEqual([]);
    expect(screen.queryByRole('region', { name: PINNED })).toBeNull();
  });

  test('UIAC-SCR069-03 AC-F098-03 "Mută sus" of the second widget is announced and focus stays on its toolbar', async () => {
    const world = trainerWorld();
    const { user } = open(world, fakeIdentity(), width);
    await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
    const second = await screen.findByRole('group', { name: PENDING });
    await user.click(within(second).getByRole('button', { name: action(tWidgets('dashboard.moveUp'), PENDING) }));
    expect(
      await screen.findByText(tWidgets('dashboard.moved', { widget: PENDING, position: '1', total: '2' })),
    ).toBeTruthy();
    expect(order()).toEqual([PENDING, MY_CLIENTS]);
    await waitFor(() =>
      expect(document.activeElement?.closest('[role="group"]')?.getAttribute('aria-label')).toBe(PENDING),
    );
  });
});

describe.each(WIDTHS)('SCR-069 add and configure a pinned widget at %i px', (width) => {
  const B = '0a0a0a0a-0000-4000-8000-0000000000b2' as AccountId;
  function twoClients() {
    const world = trainerWorld();
    world.consent.connections.push(
      connection(B, {
        myPosition: 'trainer',
        trainerId: TRAINER.id,
        clientLabel: 'Bogdan – doar antrenamente',
        grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
      }),
    );
    return world;
  }

  test('AC-F098-12 adding the food widget opens the chooser first, lists only the clients that share nutrition, and stores only { relationshipId }', async () => {
    const world = twoClients();
    const identity = fakeIdentity();
    const { user } = open(world, identity, width);
    await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
    await user.click(await screen.findByRole('button', { name: tWidgets('dashboard.add') }));
    const sheet = await screen.findByRole('dialog', { name: tWidgets('dashboard.add') });
    await user.click(within(sheet).getByRole('button', { name: FOOD_WIDGET }));
    // The chooser comes before the widget exists; nothing is added yet.
    const chooser = await screen.findByRole('dialog', { name: FOOD_WIDGET });
    expect(screen.queryByRole('region', { name: FOOD_WIDGET })).toBeNull();
    expect(await within(chooser).findByRole('button', { name: LABEL })).toBeTruthy();
    expect(within(chooser).queryByRole('button', { name: /Bogdan/ })).toBeNull();
    await user.click(within(chooser).getByRole('button', { name: LABEL }));
    expect(await screen.findByText(tWidgets('dashboard.added', { widget: FOOD_WIDGET }))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(identity.layouts.trainer_home?.revision).toBe(1));
    const saved = identity.layouts.trainer_home?.layout.widgets.find((w) => w.type === 'client_food_today');
    expect(saved?.config).toEqual({ relationshipId: world.pair.relationshipId });
    expect(await screen.findByText('Iaurt natural')).toBeTruthy();
  });

  test('"Configurează" on a pinned widget lists the clients that share the category and replaces only the relationship id', async () => {
    const world = twoClients();
    const identity = fakeIdentity();
    const bogdan = world.consent.connections[1]?.relationshipId ?? '';
    identity.layouts.trainer_home = record(
      1,
      placement('my_clients', 'L'),
      placement('client_last_session', 'M', { relationshipId: world.pair.relationshipId }),
    );
    const { user } = open(world, identity, width);
    await screen.findByRole('region', { name: tWidgets('trainerWidgets.session.title') });
    await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
    const toolbar = await screen.findByRole('group', { name: tWidgets('trainerWidgets.session.title') });
    await user.click(
      within(toolbar).getByRole('button', {
        name: action(tWidgets('dashboard.configure'), tWidgets('trainerWidgets.session.title')),
      }),
    );
    const chooser = await screen.findByRole('dialog', {
      name: action(tWidgets('dashboard.configure'), tWidgets('trainerWidgets.session.title')),
    });
    // Workouts: both clients share them.
    expect(await within(chooser).findByRole('button', { name: LABEL })).toBeTruthy();
    await user.click(within(chooser).getByRole('button', { name: /Bogdan/ }));
    await user.click(screen.getByRole('button', { name: tWidgets('dashboard.done') }));
    await waitFor(() => expect(identity.layouts.trainer_home?.revision).toBe(2));
    const saved = identity.layouts.trainer_home?.layout.widgets.find((w) => w.type === 'client_last_session');
    expect(saved?.config).toEqual({ relationshipId: bogdan });
    expect(Object.keys(saved?.config ?? {})).toEqual(['relationshipId']);
  });
});
