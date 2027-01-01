// Audit S41 (navigation.md §6, UI-D22): each child screen has one "Înapoi", and it leads to the parent.
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/all.ts';

const CHILDREN: ReadonlyArray<readonly [route: string, parent: string]> = [
  ['/mancare/obiective', '/mancare/2026-12-08'],
  ['/mancare/raport', '/mancare/2026-12-08'],
  ['/mancare/mese?data=2026-12-01', '/mancare/2026-12-01'],
  ['/mancare/analiza', '/mancare/2026-12-08'],
  ['/mancare/alimente-proprii', '/mancare/2026-12-08'],
  ['/mancare/idei?data=2026-12-01', '/mancare/2026-12-01'],
  ['/mancare/tendinte', '/mancare/2026-12-08'],
  ['/partajare?data=2026-12-01', '/mancare/2026-12-01'],
  ['/antrenamente/activ', '/antrenamente'],
  ['/antrenamente/activitate', '/antrenamente'],
  ['/antrenamente/calendar/2026-12', '/antrenamente'],
  ['/antrenamente/locuri', '/antrenamente'],
  ['/antrenamente/program', '/antrenamente'],
  ['/conexiuni/invita', '/conexiuni'],
  ['/conexiuni/invitatii', '/conexiuni'],
  ['/invitatie', '/conexiuni'],
  ['/setari/notificari', '/cont'],
  ['/setari/mementouri', '/setari/notificari'],
  ['/cont/export', '/cont'],
  ['/cont/import', '/cont'],
  ['/cont/activitati', '/cont'],
  ['/cont/activitati/import', '/cont/activitati'],
  ['/cont/acord', '/cont'],
];

describe.each(WIDTHS)('audit S41 at %i px', (width) => {
  test.each(CHILDREN)('%s has one "Înapoi" that leads to %s', async (route, parent) => {
    const { user } = renderApp({ route, width, account: CLIENT });
    const backs = await screen.findAllByRole('button', { name: t('action.back') });
    expect(backs).toHaveLength(1);
    expect(screen.queryByRole('link', { name: t('action.back') })).toBeNull();
    await user.click(backs[0] as HTMLElement);
    await waitFor(() => expect(window.location.pathname).toBe(parent));
  });
});
