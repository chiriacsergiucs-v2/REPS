// Review findings on copy and focus: Romanian plural sets and reps, the dialogs' safe button, one set of cost words,
// the missing-kind message, focus after a deleted row or a closed form, and focus on a refused field.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent, { type UserEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { costOptions } from '@reps/app-core/time-cost';
import { clearPendingStore } from '@reps/backend';
import type { CoachingPlans } from '@reps/domain-coaching';
import type { CommunityData } from '@reps/domain-discovery/data';
import type { FoodTemplates } from '@reps/domain-food';
import type { HealthData } from '@reps/domain-health/data';
import { t } from '@reps/i18n';
import { tBody } from '@reps/i18n/body';
import { tHealth } from '@reps/i18n/health';
import { tReminders } from '@reps/i18n/reminders';
import { tS1 } from '@reps/i18n/screens-s1';
import { tCommunity } from '@reps/i18n/screens-s2';
import { tS4 } from '@reps/i18n/screens-s4';
import { ok } from '@reps/shared/result';
import { AssignedWorkoutsScreen } from '../../apps/web/src/domains/coaching/ui/AssignedWorkoutsScreen.tsx';
import { AssignPlanScreen } from '../../apps/web/src/domains/coaching/ui/AssignPlanScreen.tsx';
import { PlansScreen } from '../../apps/web/src/domains/coaching/ui/PlansScreen.tsx';
import { CommunityPostScreen } from '../../apps/web/src/domains/discovery/ui/CommunityPostScreen.tsx';
import { TrainerTemplatesScreen } from '../../apps/web/src/domains/food/ui/TrainerTemplatesScreen.tsx';
import { CycleScreen } from '../../apps/web/src/domains/health/ui/CycleScreen.tsx';
import { ToastProvider } from '../../apps/web/src/ui-kit/index.ts';
import { CLIENT, renderApp } from '../find-it/setup.tsx';
import '../find-it/modules/all.ts';

const app = vi.hoisted(() => ({ body: {} as Record<string, unknown>, planDays: {} as Record<string, unknown> }));
vi.mock('../../apps/web/src/domains/body/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  bodyData: new Proxy({}, { get: (_t, name: string) => app.body[name] }),
}));
vi.mock('../../apps/web/src/domains/food/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  foodPlanDays: new Proxy({}, { get: (_t, name: string) => app.planDays[name] }),
}));

const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as never;
const CLIENT_ID = 'cc000000-0000-4000-8000-000000000002' as never;

beforeEach(() => clearPendingStore());

const inApp = (node: React.ReactElement) => render(<ToastProvider routeKey="x">{node}</ToastProvider>);
const button = (name: string) => screen.findByRole('button', { name });
const focused = (element: () => Element) => waitFor(() => expect(document.activeElement).toBe(element()));
async function inDialog(user: UserEvent, name: string) {
  await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }));
}

const plan = (n: number) => ({
  id: `dd000000-0000-4000-8000-00000000000${n}` as never,
  name: `Plan ${n}`,
  revision: 1,
  version: 1,
  content: { note: '', exercises: [{ name: 'Genuflexiuni', sets: 3, reps: 8 }] } as never,
});

/** Plans that a delete really removes. */
function plans() {
  let rows = [plan(1), plan(2)];
  const data = {
    listPlans: async () => ok(rows),
    deletePlan: async ({ planId }: { planId: string }) => {
      rows = rows.filter((p) => p.id !== planId);
      return ok({ planId });
    },
    savePlan: async () => ok({}),
  } as unknown as CoachingPlans;
  inApp(<PlansScreen data={data} accountId={ME} assignHref={(id) => `/plan/${id}`} />);
}

describe('copy', () => {
  test('sets and reps take the Romanian plural forms', async () => {
    const workout = (n: number, sets: number, reps: number) => ({
      id: `w${n}`,
      name: `Antrenament ${n}`,
      countedWeek: '2026-12-07',
      dueDate: '2026-12-08',
      originalDueDate: '2026-12-08',
      content: { note: '', exercises: [{ name: `E${n}`, sets, reps }] },
    });
    const data = {
      listAssignedWorkouts: async () => ok([workout(1, 1, 1), workout(2, 3, 8), workout(3, 20, 25)]),
    } as unknown as CoachingPlans;
    inApp(<AssignedWorkoutsScreen movable={false} data={data} accountId={ME} />);
    expect(await screen.findByText('E1: 1 set × 1 repetare')).toBeTruthy();
    expect(screen.getByText('E2: 3 seturi × 8 repetări')).toBeTruthy();
    expect(screen.getByText('E3: 20 de seturi × 25 de repetări')).toBeTruthy();
  });

  test('the filters and the recipe labels use one set of cost words', () => {
    expect(
      costOptions()
        .slice(0, 3)
        .map((o) => o.label),
    ).toEqual((['cheap', 'medium', 'expensive'] as const).map((level) => t(`food.ideas.cost.${level}`)));
  });

  test('the meal reminder intro asks when to remind', () => {
    expect(tReminders('reminders.intro')).toContain('Alege când să îți amintim să notezi o masă.');
  });

  test('a measurement saved with no kind says to choose one', async () => {
    app.body = { listMeasurements: async () => ok([]) };
    const { user } = renderApp({ route: '/cont/masuratori', account: CLIENT });
    await user.click(await screen.findByRole('link', { name: tBody('body.measure.add') }));
    await user.click(await button(tBody('body.measure.save')));
    expect((await screen.findByRole('alert')).textContent).toBe(tBody('body.measure.kindRequired'));
  });
});

describe('the trainer’s plans', () => {
  test('deleting a row moves focus to the next row, then to "Plan nou"', async () => {
    const user = userEvent.setup();
    plans();
    const remove = (n: number) => tS4('plans.deleteAccessible', { plan: `Plan ${n}` });
    await user.click(await button(remove(1)));
    expect(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: t('action.cancel') }),
    ).toBeTruthy();
    await inDialog(user, tS4('plans.delete'));
    await focused(() => screen.getByRole('link', { name: tS4('plans.assignAccessible', { plan: 'Plan 2' }) }));
    await user.click(await button(remove(2)));
    await inDialog(user, tS4('plans.delete'));
    await focused(() => screen.getByRole('button', { name: tS4('plans.new') }));
  });

  test('cancel and save give focus back to "Plan nou"', async () => {
    const user = userEvent.setup();
    plans();
    await user.click(await button(tS4('plans.new')));
    await user.click(await button(tS4('plans.cancel')));
    await focused(() => screen.getByRole('button', { name: tS4('plans.new') }));
    await user.click(await button(tS4('plans.editAccessible', { plan: 'Plan 1' })));
    await user.click(await button(tS4('plans.save')));
    await focused(() => screen.getByRole('button', { name: tS4('plans.new') }));
  });

  test('a removed exercise row leaves focus on the row before it', async () => {
    const user = userEvent.setup();
    plans();
    await user.click(await button(tS4('plans.new')));
    await user.click(await button(tS4('plans.addExercise')));
    await user.click(await button(tS4('plans.removeExercise', { n: '2' })));
    await focused(() => screen.getByRole('textbox', { name: tS4('plans.exerciseName') }));
  });
});

test('taking back an assignment moves focus, and the safe button is the shared cancel', async () => {
  const user = userEvent.setup();
  let rows = [
    {
      id: 'a1',
      planId: plan(1).id,
      clientId: CLIENT_ID,
      version: 1,
      dueDate: '2026-12-10',
      originalDueDate: '2026-12-10',
    },
  ];
  const data = {
    listPlans: async () => ok([plan(1)]),
    listAssignments: async () => ok(rows),
    unassignPlan: async () => {
      rows = [];
      return ok({});
    },
  } as unknown as CoachingPlans;
  inApp(
    <AssignPlanScreen data={data} accountId={ME} planId={plan(1).id} clients={[{ id: CLIENT_ID, label: 'Ana' }]} />,
  );
  await user.click(await screen.findByRole('button', { name: /^Retrage antrenamentul: Ana/ }));
  expect(within(await screen.findByRole('alertdialog')).getByRole('button', { name: t('action.cancel') })).toBeTruthy();
  await inDialog(user, tS4('assign.remove'));
  await focused(() => screen.getByRole('heading', { name: tS4('assign.listTitle') }));
});

test('food templates keep focus after cancel and delete', async () => {
  const user = userEvent.setup();
  let rows = [
    {
      id: 'ee000000-0000-4000-8000-000000000001',
      trainerId: ME,
      name: 'Ovăz',
      basis: 'per_100_g',
      energyUnit: 'kcal',
      energyValue: '380',
      revision: 1,
    },
  ];
  const data = {
    listOwnTemplates: async () => ok(rows),
    listSends: async () => ok([]),
    deleteTemplate: async () => {
      rows = [];
      return ok({});
    },
  } as unknown as FoodTemplates;
  inApp(<TrainerTemplatesScreen templates={data} accountId={ME} clients={[]} />);
  await user.click(await button(tS4('templates.formNew')));
  await user.click(await button(tS4('templates.cancel')));
  await focused(() => screen.getByRole('button', { name: tS4('templates.formNew') }));
  await user.click(await button(tS4('templates.deleteAccessible', { name: 'Ovăz' })));
  expect(within(await screen.findByRole('alertdialog')).getByRole('button', { name: t('action.cancel') })).toBeTruthy();
  await inDialog(user, tS4('templates.delete'));
  await focused(() => screen.getByRole('button', { name: tS4('templates.formNew') }));
});

test('deleting the only cycle day moves focus to the history heading', async () => {
  const user = userEvent.setup();
  let rows = [
    {
      id: 'ee000000-0000-4000-8000-000000000001',
      journalDate: '2026-12-01',
      periodStart: true,
      periodEnd: false,
      flow: null,
      symptoms: [],
      note: null,
      revision: 1,
    },
  ];
  const data = {
    getConsent: async () => ok({ id: 'c1', givenAt: '2026-12-01T10:00:00.000Z', withdrawnAt: null }),
    listEntries: async () => ok(rows),
    estimate: async () => ok(null),
    listShares: async () => ok([]),
    deleteEntry: async () => {
      rows = [];
      return ok({});
    },
  } as unknown as HealthData;
  inApp(
    <CycleScreen
      data={data}
      accountId={ME}
      today={'2026-12-08' as never}
      trainers={[]}
      privacyHref="/confidentialitate"
    />,
  );
  await user.click(
    await screen.findByRole('button', { name: new RegExp(`^${tHealth('health.history.delete')}.*2026`) }),
  );
  await inDialog(user, tHealth('health.history.delete'));
  await focused(() => screen.getByRole('heading', { name: tHealth('health.history.title') }));
});

describe('a refused field takes focus', () => {
  test('the Today checklist label', async () => {
    app.planDays = { listDay: async () => ok([]) };
    const { user } = renderApp({ route: '/jurnal/lista', account: CLIENT });
    await user.click(await button(tS1('plan.add.save')));
    const label = screen.getByRole('textbox', { name: tS1('plan.add.label') });
    await focused(() => label);
    expect(label.getAttribute('aria-invalid')).toBe('true');
  });

  test('a community comment and a report reason', async () => {
    const user = userEvent.setup();
    const post = {
      postId: CLIENT_ID,
      authorHandle: 'h1',
      authorName: 'Alex',
      title: 'Salut',
      body: 'Text',
      publishedAt: '2026-12-01T10:00:00.000Z',
    };
    const data = {
      getPost: async () => ok(post),
      listComments: async () => ok({ rows: [], next: null }),
      getViewer: async () => ok(null),
      listOwnPosts: async () => ok([]),
    } as unknown as CommunityData;
    inApp(<CommunityPostScreen data={data} postId={CLIENT_ID} accountId={ME} editHref={() => '/e'} signInHref="/s" />);
    await user.click(await button(tCommunity('community.comments.send')));
    await focused(() => screen.getByRole('textbox', { name: tCommunity('community.comments.label') }));
    await user.click(await button(tCommunity('community.post.report')));
    const dialog = await screen.findByRole('dialog');
    const reason = within(dialog).getByRole<HTMLTextAreaElement>('textbox');
    await user.click(reason);
    await user.paste('a'.repeat(5000));
    await user.click(within(dialog).getByRole('button', { name: tCommunity('community.report.send') }));
    await focused(() => reason);
  });
});
