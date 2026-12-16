// Shared steps of the consent find-it tests: sign in through the identity fake (SCR-001) and read the app's path.
import { screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { t } from '../../../apps/web/src/platform/i18n/index.ts';
import { GOOD_CODE } from '../fakes/identity.ts';

export const appPath = (): string => `${window.location.pathname}${window.location.search}`;

export async function signIn(user: UserEvent, email = 'ana@example.test'): Promise<void> {
  await user.type(await screen.findByLabelText(t('auth.email.label')), email);
  await user.click(screen.getByRole('button', { name: t('auth.sendCode') }));
  await screen.findByText(t('auth.codeSent', { email }));
  await user.type(screen.getByLabelText(t('auth.code.label')), GOOD_CODE);
  await user.click(screen.getByRole('button', { name: t('auth.verify') }));
}
