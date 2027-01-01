// Audit P5-23 and UI audit B2: a form with unsaved input asks before the person leaves it, a clean or saved one does
// not, a reload is asked about, and the skip link is no leave.
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { tReminders } from '@reps/i18n/reminders';
import type { Instant } from '@reps/shared/time';
import { href } from '../../../apps/web/src/app/router.tsx';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, expectAccessible, renderApp } from '../setup.tsx';
import '../modules/all.ts';

const stored = { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant };

afterEach(async () => {
  try {
    await expectAccessible();
  } finally {
    cleanup();
    // A closing dialog's history step lands before the next test sets its route.
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
});

const FORMS = [
  { form: 'daily goal', route: '/mancare/obiective', field: () => t('food.goals.energy'), typed: '2000' },
  { form: 'nutrient target', route: '/mancare/obiective', field: () => t('food.targets.amount'), typed: '25' },
  { form: 'weekly budget', route: '/mancare/obiective', field: () => t('food.budget.input'), typed: '14000' },
  {
    form: 'meal reminder',
    route: '/setari/mementouri',
    field: () => tReminders('reminders.field.time'),
    typed: '13:30',
  },
  { form: 'invitation', route: '/conexiuni/invita', field: () => t('invite.label'), typed: 'Ana' },
];

const open = (route: string) => renderApp({ route, account: CLIENT, data: { identity: fakeIdentity({ stored }) } });
const input = (name: string) => screen.findByRole<HTMLInputElement>('textbox', { name });
const leave = () => screen.getByRole('link', { name: t('nav.account') });
const question = () => screen.queryByRole('alertdialog', { name: t('dialog.discard.title') });
const atAccount = () => screen.findByRole('heading', { level: 1, name: t('account.title') });
const reloadAsked = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));

describe.each(FORMS)('the $form form', ({ route, field, typed }) => {
  test('dirty: leaving asks; keeping stays with the input, discarding leaves', async () => {
    const { user } = open(route);
    await user.type(await input(field()), typed);
    expect(reloadAsked()).toBe(true);
    await user.click(leave());
    await screen.findByRole('alertdialog', { name: t('dialog.discard.title') });
    await user.click(screen.getByRole('button', { name: t('dialog.discard.keep') }));
    await waitFor(() => expect(question()).toBeNull());
    expect(window.location.pathname).toBe(href(route));
    expect((await input(field())).value).toBe(typed);
    await user.click(leave());
    await screen.findByRole('alertdialog', { name: t('dialog.discard.title') });
    await user.click(screen.getByRole('button', { name: t('dialog.discard.confirm') }));
    expect(await atAccount()).toBeTruthy();
  });

  test('clean: leaving does not ask', async () => {
    const { user } = open(route);
    await input(field());
    expect(reloadAsked()).toBe(false);
    await user.click(leave());
    expect(await atAccount()).toBeTruthy();
    expect(question()).toBeNull();
  });
});

describe('a saved or skipped form', () => {
  test('a saved reminder leaves without asking', async () => {
    const identity = fakeIdentity({ stored });
    const { user } = renderApp({ route: '/setari/mementouri', account: CLIENT, data: { identity } });
    await user.type(await input(tReminders('reminders.field.time')), '13:30');
    await user.click(screen.getByRole('button', { name: tReminders('reminders.save') }));
    await screen.findByText(tReminders('reminders.saved'));
    await user.click(leave());
    expect(await atAccount()).toBeTruthy();
    expect(question()).toBeNull();
  });

  test('P5-12 the skip link moves focus to the content with no question and no history step', async () => {
    const { user } = open('/setari/mementouri');
    await user.type(await input(tReminders('reminders.field.time')), '13:30');
    const steps = window.history.length;
    await user.click(screen.getByRole('link', { name: t('shell.skip') }));
    expect(document.activeElement).toBe(screen.getByRole('main'));
    expect(window.history.length).toBe(steps);
    expect(question()).toBeNull();
  });
});
