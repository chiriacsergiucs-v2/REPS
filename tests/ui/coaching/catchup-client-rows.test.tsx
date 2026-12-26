// UI audit B3, SCR-030: the client rows the app passes stay on the page while the week tags load or cannot be read.
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { t } from '@reps/i18n';
import type { CoachingWeekTags } from '@reps/domain-coaching';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import { ClientsList } from '../../../apps/web/src/domains/coaching/ui/ClientsList.tsx';
import type { Connection } from '../../../apps/web/src/domains/consent/index.ts';

const client = {
  relationshipId: 'aaaaaaaa-0000-4000-8000-000000000001' as Uuid,
  clientId: 'bbbbbbbb-0000-4000-8000-000000000001' as AccountId,
  trainerId: 'bbbbbbbb-0000-4000-8000-0000000000ff' as AccountId,
  clientLabel: null,
  clientName: 'Ana',
  clientEmail: 'ana@example.test',
} as unknown as Connection;

const list = (listWeekTags: CoachingWeekTags['listWeekTags']) => (
  <ClientsList
    clients={[client]}
    tags={{ listWeekTags } as unknown as CoachingWeekTags}
    accountId={'bbbbbbbb-0000-4000-8000-0000000000ff' as AccountId}
    thisWeek={'2026-12-07' as CivilDate}
    renderClient={() => <a href="/client">Rândul Anei</a>}
  />
);

test('the client row is drawn while the tags load', () => {
  render(list(() => new Promise(() => {})));
  expect(screen.getByRole('link', { name: 'Rândul Anei' })).toBeTruthy();
});

test('the client row stays beside the alert when the tags cannot be read', async () => {
  render(list(async () => err({ kind: 'server' } as never)));
  expect((await screen.findByRole('alert')).textContent).toContain(t('coaching.tags.loadFailed'));
  expect(screen.getAllByRole('link', { name: 'Rândul Anei' })).toHaveLength(1);
  expect(screen.getByRole('button', { name: t('action.retry') })).toBeTruthy();
});
