// CMP-169 ConnectedBanner, the SCR-010 slot of WP-058: UIAC-SCR010-03 at component level (SCR-010 itself is not
// mounted yet; its composition in apps/web/src/app mounts this banner). T-006: the banner shows the categories the server
// confirmed at acceptance.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { ConnectionBanner } from '../../apps/web/src/domains/consent/index.ts';
import { t } from '@reps/i18n';

const note = (workouts: string, nutrition: string) =>
  window.sessionStorage.setItem(
    'reps.invitation.accepted',
    JSON.stringify({ relationshipId: 'r1', trainer: 'Alex', workouts, nutrition }),
  );

beforeEach(() => window.sessionStorage.clear());

describe('CMP-169 connection banner', () => {
  test('UIAC-SCR010-03 T-006 workouts ticked for Alex: "Conexiune cu Alex · Partajat: antrenamente" as a status', async () => {
    note('shared', 'not_shared');
    render(<ConnectionBanner sharingHref={(id) => `/REPS/conexiuni/antrenor/${id}`} />);
    // The region is mounted empty and the text arrives in it, so it is announced.
    await screen.findByRole('link');
    const status = screen.getByRole('status');
    expect(status.textContent).toContain(
      t('journal.connected', { trainer: 'Alex', categories: t('category.workouts') }),
    );
    expect(screen.getByRole('link').getAttribute('href')).toBe('/REPS/conexiuni/antrenor/r1');
  });

  test('UIAC-SCR032-04 nothing ticked: "Conexiune cu Alex · Partajat: nimic"; dismissing removes it', async () => {
    note('not_shared', 'not_shared');
    render(<ConnectionBanner sharingHref={(id) => `/x/${id}`} />);
    expect(
      await screen.findByText(t('journal.connected', { trainer: 'Alex', categories: t('category.none') })),
    ).toBeTruthy();
    await userEvent.setup().click(screen.getByRole('button', { name: t('action.close') }));
    expect(screen.getByRole('status').textContent).toBe('');
    expect(window.sessionStorage.getItem('reps.invitation.accepted')).toBeNull();
  });

  test('SCR-010 no acceptance in this tab: no banner', async () => {
    render(<ConnectionBanner sharingHref={(id) => id} />);
    // Wait past the read of the note, which happens after mount.
    await new Promise((resolve) => setTimeout(resolve));
    expect(screen.getByRole('status').textContent).toBe('');
  });
});
