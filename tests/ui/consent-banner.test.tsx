// CMP-169 ConnectedBanner, the SCR-010 slot of WP-058: UIAC-SCR010-03 at component level (SCR-010 itself is not
// mounted yet; its composition in apps/web/src/app mounts this banner). T-006: the banner shows the categories the server
// confirmed at acceptance.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { ConnectionBanner } from '../../apps/web/src/domains/consent/index.ts';
import { t } from '../../apps/web/src/platform/i18n/index.ts';

const note = (workouts: string, nutrition: string) =>
  window.sessionStorage.setItem(
    'ritm.invitation.accepted',
    JSON.stringify({ relationshipId: 'r1', trainer: 'Alex', workouts, nutrition }),
  );

beforeEach(() => window.sessionStorage.clear());

describe('CMP-169 connection banner', () => {
  test('UIAC-SCR010-03 T-006 workouts ticked for Alex: "Conexiune cu Alex · Partajat: antrenamente" as a status', () => {
    note('shared', 'not_shared');
    render(<ConnectionBanner sharingHref={(id) => `/RitM/conexiuni/antrenor/${id}`} />);
    const status = screen.getByRole('status');
    expect(status.textContent).toContain(
      t('journal.connected', { trainer: 'Alex', categories: t('category.workouts') }),
    );
    expect(screen.getByRole('link').getAttribute('href')).toBe('/RitM/conexiuni/antrenor/r1');
  });

  test('UIAC-SCR032-04 nothing ticked: "Conexiune cu Alex · Partajat: nimic"; dismissing removes it', async () => {
    note('not_shared', 'not_shared');
    render(<ConnectionBanner sharingHref={(id) => `/x/${id}`} />);
    expect(screen.getByText(t('journal.connected', { trainer: 'Alex', categories: t('category.none') }))).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: t('action.close') }));
    expect(screen.queryByRole('status')).toBeNull();
    expect(window.sessionStorage.getItem('ritm.invitation.accepted')).toBeNull();
  });

  test('SCR-010 no acceptance in this tab: no banner', () => {
    render(<ConnectionBanner sharingHref={(id) => id} />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});
