// The trainer-home widgets of SCR-069 (F-098, ADR-033, Tasks 761, 762): My clients (MyClientsWidget), Pending
// invitations, Weekly tags, and the pinned-client widgets (Pinned client, Last session, Food today, Preparation note,
// Goal) and the client chooser of their "Configurează". Each shows loading (a status), empty (its text) and an error
// with "Încearcă din nou" that reads again (AC-F098-06), and calls only the read the spec names for it (spec 5.5.1).
// The session widget shows the date and the exercise names and no count, the food widget lists entry names and no
// total (AC-F003-04, BR-025), the chooser lists only the clients that share the category and hands back only the
// relationship id (AC-F098-12). The widgets render under the real services and router with the in-memory fakes.
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err } from '@reps/shared/result';
import type { Decimal } from '@reps/shared/decimal';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import {
  ClientChooser,
  ClientFoodToday,
  ClientGoal,
  ClientLastSession,
  ClientPrepNote,
  PendingInvitations,
  PinnedClient,
  WeeklyTags,
} from '../../../apps/web/src/app/dashboard/widgets-trainer.tsx';
import { href, RouterProvider } from '../../../apps/web/src/app/router.tsx';
import { defaultData } from '../../../apps/web/src/app/production-services.ts';
import { ServicesProvider, type AppData } from '../../../apps/web/src/app/services.tsx';
import { MyClientsWidget } from '../../../apps/web/src/domains/consent/index.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { connection, invitation } from '../fakes/consent.ts';
import { ANA, LABEL, revoke, TRAINER, trainerWorld, type Trainer } from '../coaching/coaching-render.tsx';
import '../modules/coaching.ts';
import '../modules/consent.ts';

const NOW = '2026-12-08T10:00:00.000Z' as Instant;

afterEach(() => vi.restoreAllMocks());

function mount(ui: ReactElement, world: Trainer) {
  window.history.replaceState(null, '', href('/conexiuni/panou'));
  const data: AppData = {
    ...defaultData,
    identity: fakeIdentity(),
    consent: world.consent,
    coaching: world.coaching,
    strengthTrainer: world.reads.strength,
    foodTrainer: world.reads.food,
  };
  return render(
    <ServicesProvider value={{ now: () => NOW, account: TRAINER, data }}>
      <RouterProvider>{ui}</RouterProvider>
    </ServicesProvider>,
  );
}

const never = () => new Promise<never>(() => undefined);
const callNames = (world: Trainer) => world.consent.calls.map((c) => c.name);

/** The loading, empty and error states with a retry that reads again, shared by every widget. */
function readStates(
  name: string,
  setup: {
    world: () => Trainer;
    ui: (world: Trainer) => ReactElement;
    /** The one read of the widget, replaced to hold, fail or answer empty. */
    read: (world: Trainer) => { spy: (impl: () => unknown) => { mockRestore: () => void }; calls: () => number };
    emptyText: string;
    makeEmpty?: (world: Trainer) => void;
  },
) {
  test(`${name} loading: a status while the read has not answered, no error, no content`, () => {
    const world = setup.world();
    setup.read(world).spy(never);
    mount(setup.ui(world), world);
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByText(setup.emptyText)).toBeNull();
  });
  test(`${name} empty: its text`, async () => {
    const world = setup.world();
    setup.makeEmpty?.(world);
    mount(setup.ui(world), world);
    expect(await screen.findByText(setup.emptyText)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
  test(`${name} error: "Încearcă din nou" reads again and the widget recovers`, async () => {
    const world = setup.world();
    setup.makeEmpty?.(world);
    const read = setup.read(world);
    const failing = read.spy(async () => err({ kind: 'offline' }));
    mount(setup.ui(world), world);
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    const before = read.calls();
    failing.mockRestore();
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(setup.emptyText)).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
    expect(read.calls()).toBeGreaterThan(before);
  });
}

describe('SCR-069 MyClientsWidget (Task 761)', () => {
  const world = () => trainerWorld();
  const openWidget = (w: Trainer, client: ((id: string) => string) | null = (id) => href(`/conexiuni/client/${id}`)) =>
    render(<MyClientsWidget data={w.consent} hrefs={{ invite: href('/conexiuni/invita'), client }} />);

  test('loading is a status', () => {
    const w = world();
    vi.spyOn(w.consent, 'listMyConnections').mockImplementation(never);
    openWidget(w);
    expect(screen.getByRole('status')).toBeTruthy();
  });

  test('an error shows "Încearcă din nou", which reads again', async () => {
    const w = world();
    const spy = vi.spyOn(w.consent, 'listMyConnections').mockResolvedValueOnce(err({ kind: 'offline' }));
    openWidget(w);
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(new RegExp(LABEL))).toBeTruthy();
    expect(spy).toHaveBeenCalledTimes(2);
  });

  test('empty shows "Nu ai încă clienți conectați." and "Invită un client", which opens the invite screen', async () => {
    const w = world();
    w.consent.connections.length = 0;
    openWidget(w);
    expect(await screen.findByText(t('conn.noClients'))).toBeTruthy();
    expect(screen.getByRole('link', { name: t('conn.invite') }).getAttribute('href')).toBe(href('/conexiuni/invita'));
  });

  test('a client row opens SCR-042 and shows the email and what the client shares; only accepted clients are rows', async () => {
    const w = world();
    w.consent.connections.push(connection(TRAINER.id, { myPosition: 'client', trainerId: ANA.id }));
    openWidget(w);
    const row = await screen.findByRole('link', { name: new RegExp(LABEL) });
    expect(row.getAttribute('href')).toBe(href(`/conexiuni/client/${w.pair.relationshipId}`));
    expect(within(row).getByText(new RegExp(ANA.email))).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(1);
  });

  test('it calls only listMyConnections: no client journal read and no pending-invitation read', async () => {
    const w = world();
    openWidget(w);
    await screen.findByText(new RegExp(LABEL));
    expect(new Set(callNames(w))).toEqual(new Set(['listMyConnections']));
    expect(w.reads.calls).toEqual([]);
    expect(w.coaching.calls).toEqual([]);
  });
});

describe('SCR-069 Pending invitations widget (Task 762)', () => {
  const states = {
    world: () => trainerWorld(),
    ui: () => <PendingInvitations />,
    read: (w: Trainer) => ({
      spy: (impl: () => unknown) => vi.spyOn(w.consent, 'listPendingInvitations').mockImplementation(impl as never),
      calls: () => callNames(w).filter((n) => n === 'listPendingInvitations').length,
    }),
    emptyText: tWidgets('trainerWidgets.pending.none'),
  };
  readStates('Pending invitations', states);
  test('with invitations it shows their count and opens SCR-041; it calls only listPendingInvitations', async () => {
    const w = trainerWorld();
    w.consent.invitations.push(invitation({ trainerId: TRAINER.id }), invitation({ trainerId: TRAINER.id }));
    mount(<PendingInvitations />, w);
    const row = await screen.findByRole('link', { name: t('conn.pending', { n: '2' }) });
    expect(row.getAttribute('href')).toBe(href('/conexiuni/invitatii'));
    expect(new Set(callNames(w))).toEqual(new Set(['listPendingInvitations']));
  });
});

describe('SCR-069 Weekly tags widget (Task 762)', () => {
  readStates('Weekly tags', {
    world: () => trainerWorld(),
    ui: () => <WeeklyTags />,
    read: (w) => ({
      spy: (impl) => vi.spyOn(w.consent, 'listMyConnections').mockImplementation(impl as never),
      calls: () => callNames(w).filter((n) => n === 'listMyConnections').length,
    }),
    emptyText: tWidgets('trainerWidgets.tags.empty'),
    makeEmpty: (w) => {
      w.consent.connections.length = 0;
    },
  });
  test('with a client it shows the tag panel and reads the relationship list only', async () => {
    const w = trainerWorld();
    mount(<WeeklyTags />, w);
    // The panel lists the clients once the week's tags are read (the tag read is the coaching adapter's own).
    expect(await screen.findByRole('heading', { level: 3, name: t('coaching.tags.heading') })).toBeTruthy();
    expect(screen.queryByText(tWidgets('trainerWidgets.tags.empty'))).toBeNull();
    expect(new Set(callNames(w))).toEqual(new Set(['listMyConnections']));
    expect(w.reads.calls).toEqual([]);
  });
});

/** A pinned-client widget reads the connection first, then its own read; each state belongs to the second read. */
function pinnedStates(
  name: string,
  ui: (relationshipId: string) => ReactElement,
  hold: (w: Trainer) => { spy: (impl: () => unknown) => { mockRestore: () => void }; calls: () => number },
  emptyText: string,
  makeEmpty: (w: Trainer) => void,
) {
  readStates(name, {
    world: () => trainerWorld(),
    ui: (w) => ui(w.pair.relationshipId),
    read: hold,
    emptyText,
    makeEmpty,
  });
}

describe('SCR-069 Pinned client widget (Task 762)', () => {
  test('it links to the client page with the private label and the email; the connection is the only read', async () => {
    const w = trainerWorld();
    mount(<PinnedClient relationshipId={w.pair.relationshipId} />, w);
    const row = await screen.findByRole('link', { name: new RegExp(LABEL) });
    expect(row.getAttribute('href')).toBe(href(`/conexiuni/client/${w.pair.relationshipId}`));
    expect(within(row).getByText(ANA.email)).toBeTruthy();
    expect(new Set(callNames(w))).toEqual(new Set(['getConnection']));
    expect(w.reads.calls).toEqual([]);
  });
  test('loading is a status; a connection that cannot be read shows the error, and "Încearcă din nou" reads again', async () => {
    const w = trainerWorld();
    const spy = vi.spyOn(w.consent, 'getConnection').mockImplementationOnce(never);
    const first = mount(<PinnedClient relationshipId={w.pair.relationshipId} />, w);
    expect(screen.getByRole('status')).toBeTruthy();
    first.unmount();
    spy.mockResolvedValueOnce(err({ kind: 'not_found' }));
    mount(<PinnedClient relationshipId={w.pair.relationshipId} />, w);
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('link', { name: new RegExp(LABEL) })).toBeTruthy();
    expect(spy).toHaveBeenCalledTimes(3);
  });
});

describe('SCR-069 Client last session widget (Task 762)', () => {
  pinnedStates(
    'Last session',
    (id) => <ClientLastSession relationshipId={id} />,
    (w) => ({
      spy: (impl) => vi.spyOn(w.reads.strength, 'listClientSessions').mockImplementation(impl as never),
      calls: () => w.reads.calls.filter((c) => c.name === 'listClientSessions').length,
    }),
    tWidgets('trainerWidgets.session.none'),
    (w) => {
      w.reads.sessions.length = 0;
    },
  );
  test('it shows the date and the exercise names of the newest session, no count, and opens SCR-044', async () => {
    const w = trainerWorld();
    mount(<ClientLastSession relationshipId={w.pair.relationshipId} />, w);
    const row = await screen.findByRole('link', { name: /8 dec/ });
    const newest = w.reads.sessions.find((s) => s.sessionDate === '2026-12-08');
    expect(row.getAttribute('href')).toBe(href(`/conexiuni/client/${w.pair.relationshipId}/sesiune/${newest?.id}`));
    expect(within(row).getByText('Ramat cu haltera')).toBeTruthy();
    // The two sets of that day are one exercise name; no set count, no total, no weights.
    expect(row.textContent).not.toMatch(/\b2\b|seturi|kg|total/i);
    expect(screen.queryByText(/7 dec/)).toBeNull();
    expect(new Set(w.reads.calls.map((c) => c.name))).toEqual(new Set(['listClientSessions']));
  });
});

describe('SCR-069 Client food today widget (Task 762)', () => {
  pinnedStates(
    'Food today',
    (id) => <ClientFoodToday relationshipId={id} />,
    (w) => ({
      spy: (impl) => vi.spyOn(w.reads.food, 'getClientFoodDay').mockImplementation(impl as never),
      calls: () => w.reads.calls.filter((c) => c.name === 'getClientFoodDay').length,
    }),
    tWidgets('trainerWidgets.food.none'),
    (w) => {
      w.reads.entries.length = 0;
    },
  );
  test('it lists the names of the entries of today and never a total or an amount, and opens SCR-045', async () => {
    const w = trainerWorld();
    mount(<ClientFoodToday relationshipId={w.pair.relationshipId} />, w);
    expect(await screen.findByText('Iaurt natural')).toBeTruthy();
    expect(screen.getByText('Gustare')).toBeTruthy();
    expect(screen.getByRole('link', { name: tWidgets('trainerWidgets.food.open') }).getAttribute('href')).toBe(
      href(`/conexiuni/client/${w.pair.relationshipId}/mancare/2026-12-08`),
    );
    expect(document.body.textContent ?? '').not.toMatch(/kcal|kJ|total|90|375/i);
    expect(new Set(w.reads.calls.map((c) => c.name))).toEqual(new Set(['getClientFoodDay']));
  });
  test('an entry without a name shows "Fără denumire"', async () => {
    const w = trainerWorld();
    for (const entry of w.reads.entries) entry.foodName = null;
    mount(<ClientFoodToday relationshipId={w.pair.relationshipId} />, w);
    expect((await screen.findAllByText(tWidgets('trainerWidgets.food.unnamed'))).length).toBe(2);
  });
});

describe('SCR-069 Client preparation note widget (Task 762)', () => {
  pinnedStates(
    'Preparation note',
    (id) => <ClientPrepNote relationshipId={id} />,
    (w) => ({
      spy: (impl) => vi.spyOn(w.coaching, 'getPreparationNote').mockImplementation(impl as never),
      calls: () => w.coaching.calls.filter((c) => c.name === 'getPreparationNote').length,
    }),
    tWidgets('trainerWidgets.prep.none'),
    () => undefined,
  );
  test("it shows the trainer's own note for the pair and reads nothing else of coaching", async () => {
    const w = trainerWorld();
    w.coaching.prep.set(w.pair.relationshipId, {
      relationshipId: w.pair.relationshipId as Uuid,
      body: 'Verifică somnul și umerii',
      updatedAt: NOW,
      revision: 1,
      hidden: false,
    });
    mount(<ClientPrepNote relationshipId={w.pair.relationshipId} />, w);
    expect(await screen.findByText('Verifică somnul și umerii')).toBeTruthy();
    expect(new Set(w.coaching.calls.map((c) => c.name))).toEqual(new Set(['getPreparationNote']));
  });
});

describe('SCR-069 Client goal widget (Task 762)', () => {
  pinnedStates(
    'Goal',
    (id) => <ClientGoal relationshipId={id} />,
    (w) => {
      // The fake has no call log for this read, so a counting wrapper goes under the spy.
      const real = w.reads.food.getClientGoals.bind(w.reads.food);
      let count = 0;
      w.reads.food.getClientGoals = (input) => {
        count += 1;
        return real(input);
      };
      return {
        spy: (impl) => vi.spyOn(w.reads.food, 'getClientGoals').mockImplementation(impl as never),
        calls: () => count,
      };
    },
    tWidgets('trainerWidgets.goal.none'),
    () => undefined,
  );
  test('it shows the energy of the newest goal that has started, not a goal that starts later', async () => {
    const w = trainerWorld();
    const base = { clientId: ANA.id as AccountId, proteinG: null, fatG: null, carbohydrateG: null, revision: 1 };
    w.reads.goals.push(
      {
        ...base,
        id: '00000000-0000-4000-8000-0000000000e1' as Uuid,
        setBy: TRAINER.id,
        energy: { value: '2000' as Decimal, unit: 'kcal' },
        effectiveFrom: '2026-12-01' as CivilDate,
      },
      {
        ...base,
        id: '00000000-0000-4000-8000-0000000000e2' as Uuid,
        setBy: TRAINER.id,
        energy: { value: '2600' as Decimal, unit: 'kcal' },
        effectiveFrom: '2027-01-01' as CivilDate,
      },
    );
    mount(<ClientGoal relationshipId={w.pair.relationshipId} />, w);
    expect(
      await screen.findByText(tWidgets('trainerWidgets.goal.energy', { value: '2.000', unit: 'kcal' })),
    ).toBeTruthy();
    expect(screen.queryByText(/2\.600/)).toBeNull();
  });
});

describe('SCR-069 client widgets on an open trainer home (BR-024, ADR-011)', () => {
  function threeWidgets() {
    const w = trainerWorld();
    w.reads.goals.push({
      id: '00000000-0000-4000-8000-0000000000e1' as Uuid,
      clientId: ANA.id as AccountId,
      setBy: TRAINER.id,
      energy: { value: '2000' as Decimal, unit: 'kcal' },
      proteinG: null,
      fatG: null,
      carbohydrateG: null,
      effectiveFrom: '2026-12-01' as CivilDate,
      revision: 1,
    });
    const id = w.pair.relationshipId;
    mount(
      <>
        <ClientFoodToday relationshipId={id} />
        <ClientLastSession relationshipId={id} />
        <ClientGoal relationshipId={id} />
      </>,
      w,
    );
    return w;
  }
  const goalText = tWidgets('trainerWidgets.goal.energy', { value: '2.000', unit: 'kcal' });
  async function shown() {
    expect(await screen.findByText('Iaurt natural')).toBeTruthy();
    expect(await screen.findByText('Ramat cu haltera')).toBeTruthy();
    expect(await screen.findByText(goalText)).toBeTruthy();
  }
  function gone() {
    expect(screen.queryByText('Iaurt natural')).toBeNull();
    expect(screen.queryByText('Ramat cu haltera')).toBeNull();
    expect(screen.queryByText(goalText)).toBeNull();
  }

  test('a grant revoked while the home is open: on focus the client data leaves the screen', async () => {
    const w = threeWidgets();
    await shown();
    revoke(w, 'workouts');
    revoke(w, 'nutrition');
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(gone);
  });

  test('a reread on focus that is refused drops what was shown', async () => {
    const w = threeWidgets();
    await shown();
    vi.spyOn(w.reads.food, 'getClientFoodDay').mockResolvedValue(err({ kind: 'unauthenticated' }));
    vi.spyOn(w.reads.food, 'getClientGoals').mockResolvedValue(err({ kind: 'unauthenticated' }));
    vi.spyOn(w.reads.strength, 'listClientSessions').mockResolvedValue(err({ kind: 'unauthenticated' }));
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(gone);
  });

  test('offline the client data leaves the screen and each widget says why; online it is read again', async () => {
    threeWidgets();
    await shown();
    const onLine = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => void window.dispatchEvent(new Event('offline')));
    gone();
    expect(screen.getAllByText(t('client.offline'))).toHaveLength(3);
    onLine.mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('online')));
    await shown();
    expect(screen.queryByText(t('client.offline'))).toBeNull();
  });
});

describe('SCR-069 client chooser of "Configurează" (Task 762, AC-F098-12)', () => {
  const B = '0a0a0a0a-0000-4000-8000-0000000000b1' as AccountId;
  const C = '0a0a0a0a-0000-4000-8000-0000000000c1' as AccountId;
  function threeClients() {
    const w = trainerWorld({ workouts: 'shared', nutrition: 'shared' });
    w.consent.connections.push(
      connection(B, {
        myPosition: 'trainer',
        trainerId: TRAINER.id,
        clientLabel: 'Bogdan – workouts only',
        grants: { workouts: { state: 'shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
      }),
      connection(C, {
        myPosition: 'trainer',
        trainerId: TRAINER.id,
        clientLabel: 'Cristi – nothing',
        grants: { workouts: { state: 'not_shared', version: 1 }, nutrition: { state: 'not_shared', version: 1 } },
      }),
      connection(TRAINER.id, { myPosition: 'client', trainerId: ANA.id, trainerName: 'Antrenor al meu' }),
    );
    return w;
  }

  test('a nutrition widget lists only the clients that share nutrition', async () => {
    const w = threeClients();
    mount(<ClientChooser category="nutrition" onPick={vi.fn()} />, w);
    expect(await screen.findByRole('button', { name: LABEL })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Bogdan/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Cristi/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Antrenor al meu/ })).toBeNull();
  });

  test('a workouts widget lists the clients that share workouts; a widget with no category lists every client; the trainer of the account is never listed', async () => {
    const w = threeClients();
    const first = mount(<ClientChooser category="workouts" onPick={vi.fn()} />, w);
    expect(await screen.findByRole('button', { name: LABEL })).toBeTruthy();
    expect(screen.getByRole('button', { name: /Bogdan/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Cristi/ })).toBeNull();
    first.unmount();
    mount(<ClientChooser category={null} onPick={vi.fn()} />, w);
    expect(await screen.findAllByRole('button')).toHaveLength(3);
    expect(screen.queryByRole('button', { name: /Antrenor al meu/ })).toBeNull();
  });

  test('picking a client hands back only its relationship id', async () => {
    const w = threeClients();
    const onPick = vi.fn();
    mount(<ClientChooser category="nutrition" onPick={onPick} />, w);
    await userEvent.click(await screen.findByRole('button', { name: LABEL }));
    expect(onPick).toHaveBeenCalledTimes(1);
    expect(onPick).toHaveBeenCalledWith(w.pair.relationshipId);
  });

  test('no client sharing the category: "Niciun client nu partajează aceste date."', async () => {
    const w = trainerWorld({ workouts: 'not_shared', nutrition: 'not_shared' });
    mount(<ClientChooser category="nutrition" onPick={vi.fn()} />, w);
    expect(await screen.findByText(tWidgets('trainerWidgets.choose.none'))).toBeTruthy();
  });

  test('loading is a status and a failed read shows "Încearcă din nou"', async () => {
    const w = trainerWorld();
    const spy = vi.spyOn(w.consent, 'listMyConnections').mockImplementationOnce(never);
    const first = mount(<ClientChooser category="nutrition" onPick={vi.fn()} />, w);
    expect(screen.getByRole('status')).toBeTruthy();
    first.unmount();
    spy.mockResolvedValueOnce(err({ kind: 'offline' }));
    mount(<ClientChooser category="nutrition" onPick={vi.fn()} />, w);
    expect((await screen.findByRole('alert')).textContent).toBe(t('error.generic'));
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('button', { name: LABEL })).toBeTruthy();
  });
});
