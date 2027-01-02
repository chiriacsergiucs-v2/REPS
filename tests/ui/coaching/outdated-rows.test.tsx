// Plan and food-template screens: a successful delete closes the deleted row's open form, and a command answered
// `not_found` reads the list again (the row on screen is no longer the stored one).
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import { t } from '@reps/i18n';
import { tS4 } from '@reps/i18n/screens-s4';
import type { CoachingPlan, CoachingPlans } from '@reps/domain-coaching';
import type { FoodTemplate, FoodTemplates } from '@reps/domain-food';
import { err, ok } from '@reps/shared/result';
import { AssignPlanScreen } from '../../../apps/web/src/domains/coaching/ui/AssignPlanScreen.tsx';
import { PlansScreen } from '../../../apps/web/src/domains/coaching/ui/PlansScreen.tsx';
import { TrainerTemplatesScreen } from '../../../apps/web/src/domains/food/ui/TrainerTemplatesScreen.tsx';
import { ToastProvider } from '../../../apps/web/src/ui-kit/index.ts';

const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as never;
const CLIENT_ID = 'cc000000-0000-4000-8000-000000000002' as never;
const gone = async () => err({ kind: 'not_found' as const });

beforeEach(() => clearPendingStore());

const plan: CoachingPlan = {
  id: 'dd000000-0000-4000-8000-000000000001' as never,
  name: 'Picioare',
  revision: 1,
  version: 1,
  content: { note: '', exercises: [] } as never,
};
const template: FoodTemplate = {
  id: 'ee000000-0000-4000-8000-000000000001' as never,
  trainerId: ME,
  name: 'Ovăz',
  basis: 'per_100_g',
  energyUnit: 'kcal',
  energyValue: '380' as never,
  revision: 1,
};

async function confirmDelete(user: ReturnType<typeof userEvent.setup>, opener: string, confirm: string) {
  await user.click(await screen.findByRole('button', { name: opener }));
  const dialog = await screen.findByRole('alertdialog');
  await user.click(within(dialog).getByRole('button', { name: confirm }));
}

function plans(deletePlan: CoachingPlans['deletePlan']) {
  const listPlans = vi.fn(async () => ok([plan]));
  const data = { listPlans, deletePlan } as unknown as CoachingPlans;
  render(
    <ToastProvider routeKey="x">
      <PlansScreen data={data} accountId={ME} assignHref={(id) => `/plan/${id}`} />
    </ToastProvider>,
  );
  return listPlans;
}
const openForm = async (user: ReturnType<typeof userEvent.setup>) =>
  user.click(await screen.findByRole('button', { name: tS4('plans.editAccessible', { plan: plan.name }) }));

describe('the trainer’s plans', () => {
  test('deleting the plan whose form is open closes the form', async () => {
    const user = userEvent.setup();
    plans(async () => ok({ planId: plan.id }));
    await openForm(user);
    expect(screen.getByRole('button', { name: tS4('plans.save') })).toBeTruthy();
    await confirmDelete(user, tS4('plans.deleteAccessible', { plan: plan.name }), tS4('plans.delete'));
    await waitFor(() => expect(screen.queryByRole('button', { name: tS4('plans.save') })).toBeNull());
  });

  test('a delete of a plan already gone reads the list again', async () => {
    const user = userEvent.setup();
    const listPlans = plans(gone);
    await confirmDelete(user, tS4('plans.deleteAccessible', { plan: plan.name }), tS4('plans.delete'));
    expect((await screen.findByRole('alert')).textContent).toBe(tS4('plans.gone'));
    await waitFor(() => expect(listPlans).toHaveBeenCalledTimes(2));
  });

  test('removing an assignment already gone reads the assignments again', async () => {
    const user = userEvent.setup();
    const listAssignments = vi.fn(async () =>
      ok([
        {
          id: 'a1',
          planId: plan.id,
          clientId: CLIENT_ID,
          version: 1,
          dueDate: '2026-12-10',
          originalDueDate: '2026-12-10',
        },
      ]),
    );
    const data = { listPlans: async () => ok([plan]), listAssignments, unassignPlan: gone } as unknown as CoachingPlans;
    render(
      <ToastProvider routeKey="x">
        <AssignPlanScreen data={data} accountId={ME} planId={plan.id} clients={[{ id: CLIENT_ID, label: 'Ana' }]} />
      </ToastProvider>,
    );
    await user.click(await screen.findByRole('button', { name: /Ana/ }));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', { name: tS4('assign.remove') }),
    );
    await waitFor(() => expect(listAssignments).toHaveBeenCalledTimes(2));
  });
});

function templates(over: Partial<FoodTemplates>) {
  const listOwnTemplates = vi.fn(async () => ok([template]));
  const listSends = vi.fn(async () => ok([]));
  const data = { listOwnTemplates, listSends, ...over } as unknown as FoodTemplates;
  render(
    <ToastProvider routeKey="x">
      <TrainerTemplatesScreen templates={data} accountId={ME} clients={[{ id: CLIENT_ID, label: 'Ana' }]} />
    </ToastProvider>,
  );
  return { listOwnTemplates, listSends };
}

describe('the trainer’s food templates', () => {
  const opener = tS4('templates.deleteAccessible', { name: template.name });

  test('deleting the template whose form is open closes the form', async () => {
    const user = userEvent.setup();
    templates({ deleteTemplate: async () => ok({ templateId: template.id }) });
    await user.click(await screen.findByRole('button', { name: tS4('templates.editAccessible', { name: 'Ovăz' }) }));
    expect(screen.getByRole('button', { name: tS4('templates.save') })).toBeTruthy();
    await confirmDelete(user, opener, tS4('templates.delete'));
    await waitFor(() => expect(screen.queryByRole('button', { name: tS4('templates.save') })).toBeNull());
  });

  test('a delete or a send answered not_found reads again', async () => {
    const user = userEvent.setup();
    const { listOwnTemplates, listSends } = templates({ deleteTemplate: gone, sendTemplate: gone });
    await user.click(await screen.findByRole('checkbox', { name: 'Ana, Ovăz' }));
    await waitFor(() => expect(listSends).toHaveBeenCalledTimes(2));
    await confirmDelete(user, opener, tS4('templates.delete'));
    await waitFor(() => expect(listOwnTemplates).toHaveBeenCalledTimes(2));
    expect(screen.queryByText(t('state.unconfirmed'))).toBeNull();
  });
});
