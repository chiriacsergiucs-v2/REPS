// Task 480 (first-run walkthrough): a new account sees the sheet once, a returning one does not, and skipping or closing
// still sets the flag. Romanian text through role queries, at phone and desktop width.
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import { fakeIdentity, type FakeIdentity } from '../fakes/identity.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';

function identity(seen: boolean): FakeIdentity {
  const fake = fakeIdentity();
  fake.getOnboardingSeen = async () => {
    fake.calls.push('getOnboardingSeen');
    return ok(seen);
  };
  return fake;
}

const marks = (fake: FakeIdentity) => fake.calls.filter((c) => c === 'markOnboardingSeen').length;
const sheet = () => screen.queryByRole('dialog', { name: t('onboarding.title') });
const findSheet = () => screen.findByRole('dialog', { name: t('onboarding.title') });
const open = (fake: FakeIdentity, width: 390 | 1280 = 390) =>
  renderApp({ account: CLIENT, width, data: { identity: fake } });
const press = (dialog: HTMLElement, key: Parameters<typeof t>[0]) =>
  within(dialog).getByRole('button', { name: t(key as 'onboarding.next') });

describe.each(WIDTHS)('Task 480 at %i px', (width) => {
  test('a new account walks the three steps and the flag is set once, at the end', async () => {
    const fake = identity(false);
    const { user } = open(fake, width);
    const dialog = await findSheet();
    expect(within(dialog).getByRole('heading', { name: t('onboarding.food.title') })).toBeTruthy();
    await user.click(press(dialog, 'onboarding.next'));
    expect(within(dialog).getByRole('heading', { name: t('onboarding.strength.title') })).toBeTruthy();
    await user.click(press(dialog, 'onboarding.next'));
    expect(within(dialog).getByRole('heading', { name: t('onboarding.share.title') })).toBeTruthy();
    expect(marks(fake)).toBe(0);
    await user.click(press(dialog, 'onboarding.done'));
    await waitFor(() => expect(sheet()).toBeNull());
    expect(marks(fake)).toBe(1);
  });

  test('a returning account sees no sheet', async () => {
    const fake = identity(true);
    open(fake, width);
    await waitFor(() => expect(fake.calls).toContain('getOnboardingSeen'));
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(sheet()).toBeNull();
    expect(marks(fake)).toBe(0);
  });

  test('skipping sets the flag', async () => {
    const fake = identity(false);
    const { user } = open(fake, width);
    await user.click(press(await findSheet(), 'onboarding.skip'));
    await waitFor(() => expect(sheet()).toBeNull());
    expect(marks(fake)).toBe(1);
  });
});

describe('Task 480 other endings', () => {
  test('Escape closes the sheet and sets the flag', async () => {
    const fake = identity(false);
    const { user } = open(fake);
    await findSheet();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(marks(fake)).toBe(1));
  });

  test('a failed read of the flag shows no sheet and writes nothing', async () => {
    const fake = identity(false);
    fake.getOnboardingSeen = async () => err({ kind: 'unconfirmed' }) as never;
    open(fake);
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(sheet()).toBeNull();
    expect(marks(fake)).toBe(0);
  });

  test('a signed-out visitor sees no sheet', async () => {
    const fake = identity(false);
    renderApp({ data: { identity: fake } });
    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy();
    expect(sheet()).toBeNull();
    expect(fake.calls).not.toContain('getOnboardingSeen');
  });
});
