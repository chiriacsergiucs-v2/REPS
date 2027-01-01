// T-201 for the weekly tag panel of SCR-030 (Task 342, F-090): with F-090 on a trainer's "Conexiuni" page carries the
// panel; with it off the list and its code are absent while the client list itself is unchanged by the constant.
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { connection, fakeConsent } from '../fakes/consent.ts';
import { renderApp, WIDTHS } from '../setup.tsx';
import { sectionOf, TRAINER } from './coaching-render.tsx';
import '../modules/coaching.ts';
import '../modules/consent.ts';

afterEach(() => {
  vi.unstubAllGlobals();
});

function trainerWithClient() {
  const consent = fakeConsent({ me: TRAINER.id });
  consent.connections.push(
    connection('0a0a0a0a-0000-4000-8000-00000000000a' as AccountId, {
      myPosition: 'trainer',
      trainerId: TRAINER.id,
      clientLabel: 'Ana',
    }),
  );
  return consent;
}

describe.each(WIDTHS)('SCR-030 weekly tags at %i px', (width) => {
  test('T-201 with F-090 on the panel is on the page', async () => {
    renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent: trainerWithClient() } });
    expect(await screen.findByRole('heading', { level: 3, name: t('coaching.tags.heading') })).toBeTruthy();
    expect(screen.getByRole('navigation', { name: t('coaching.tags.heading') })).toBeTruthy();
  });

  test('T-201 with F-090 off the page has no tag panel, no filter and no week buttons', async () => {
    vi.stubGlobal('__FEATURE_F_090__', false);
    renderApp({ route: '/conexiuni', width, account: TRAINER, data: { consent: trainerWithClient() } });
    const heading = await screen.findByRole('heading', { level: 2, name: t('conn.myClients') });
    expect(within(sectionOf(heading)).getByText(/Ana/)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t('coaching.tags.heading') })).toBeNull();
    expect(screen.queryByRole('combobox', { name: t('coaching.tags.filter') })).toBeNull();
    expect(screen.queryByRole('button', { name: t('coaching.tags.next') })).toBeNull();
  });
});
