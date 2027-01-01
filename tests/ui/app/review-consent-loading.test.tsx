// The consent gate (D-494): while the consent record loads, a journal route shows the loading state, not a blank screen.
import { screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeIdentity } from '../../find-it/fakes/identity.ts';
import { CLIENT, renderApp } from '../../find-it/setup.tsx';
import '../../find-it/modules/all.ts';

test('a journal route shows loading while consent is unanswered', async () => {
  const identity = fakeIdentity();
  identity.getHealthConsents = () => new Promise(() => undefined);
  renderApp({ route: '/jurnal', account: CLIENT, data: { identity } });
  expect(await screen.findByText(t('state.loading'))).toBeTruthy();
  expect(screen.queryByRole('heading', { name: t('journal.title') })).toBeNull();
});
