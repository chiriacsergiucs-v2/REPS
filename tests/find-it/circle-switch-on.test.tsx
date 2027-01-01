// Task 391: with the Care Circle switch on, each of its routes opens in the running app. The switch is a build-time
// constant, set here before the app's modules load; the data adapter is faked.
import { screen } from '@testing-library/react';
import { describe, expect, test, vi } from 'vitest';
import { tCircle } from '@reps/i18n/circle';
import { CLIENT, renderApp, WIDTHS } from './setup.tsx';
import './modules/consent.ts';

const C = vi.hoisted(() => {
  (globalThis as unknown as { __CARE_CIRCLE__: boolean }).__CARE_CIRCLE__ = true;
  return 'cc000000-0000-4000-8000-000000000001';
});

vi.mock('../../apps/web/src/domains/consent/index.ts', async (original) => {
  const answer = (value: unknown) => async () => ({ ok: true, value });
  return {
    ...(await original<Record<string, unknown>>()),
    circleData: {
      listCircles: answer([
        {
          id: 'cc000000-0000-4000-8000-000000000001',
          profileId: 'p',
          myRole: 'mama',
          isGuardian: true,
          permissions: [{ category: 'feeding', canWrite: true }],
        },
      ]),
      listEvents: answer([]),
      roster: answer({ members: [], invitations: [] }),
    },
  };
});

describe.each(WIDTHS)('Task 391 switched on at %i px', (width) => {
  const open = (route: string) => renderApp({ route, account: CLIENT, width });

  test.each([
    ['the circle list', '/conexiuni/cerc', tCircle('circle.title')],
    ['one circle', `/conexiuni/cerc/${C}`, tCircle('circle.profile', { n: '1' })],
  ])('%s opens', async (_name, route, title) => {
    open(route);
    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy();
    expect(window.location.pathname).toContain(route);
  });
});
