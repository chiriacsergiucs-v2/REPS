// SCR-003 Page not found (screens.md; ui-tests.md §3): UIAC-SCR003-02 and UIAC-SCR003-03 at 390 and 1280 px, light
// and dark (T-198, T-03 of ui-tests.md §5).
import { screen, within } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';
import '../modules/identity.ts';
import '../modules/strength.ts';

describe.each(WIDTHS)('SCR-003 at %i px', (width) => {
  test('UIAC-SCR003-02 an invalid food date shows "Pagina nu există."', async () => {
    renderApp({ route: '/mancare/2026-13-40', width, account: CLIENT });
    // A journal route waits for the consent record (ADR-044).
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    expectHeadingOutline();
  });

  test('UIAC-SCR003-03 a signed-in account on /nu-exista sees the page inside the full shell with 5 navigation links', () => {
    renderApp({ route: '/nu-exista', width, account: CLIENT });
    expect(screen.getByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    const nav = screen.getByRole('navigation');
    const links = within(nav).getAllByRole('link');
    expect(links.map((link) => link.textContent)).toEqual([
      t('nav.journal'),
      t('nav.food'),
      t('nav.workouts'),
      t('nav.progress'),
      t('nav.connections'),
    ]);
    expect(screen.getByRole('link', { name: t('nav.account') })).toBeTruthy();
    expect(screen.getByRole('link', { name: t('notFound.home') })).toBeTruthy();
    expectHeadingOutline();
  });

  test('SCR-003 signed out: the shell has no navigation and offers "Intră în cont" (RV3-030)', () => {
    renderApp({ route: '/nu-exista', width, account: null });
    expect(screen.getByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('link', { name: t('nav.account') })).toBeNull();
    expect(screen.getByRole('link', { name: t('nav.signIn') })).toBeTruthy();
  });

  test('T-198 SCR-003 renders in the dark system theme with the same content', () => {
    renderApp({ route: '/nu-exista', width, account: CLIENT, theme: 'dark' });
    expect(window.matchMedia('(prefers-color-scheme: dark)').matches).toBe(true);
    expect(screen.getByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    expect(within(screen.getByRole('navigation')).getAllByRole('link')).toHaveLength(5);
  });

  test('SCR-003 the navigation marks the current destination by path prefix and moves focus to the h1', async () => {
    const { user } = renderApp({ route: '/mancare/2026-12-07', width, account: CLIENT });
    const food = screen.getByRole('link', { name: t('nav.food') });
    expect(food.getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: t('nav.journal') }).getAttribute('aria-current')).toBeNull();
    await user.click(screen.getByRole('link', { name: t('nav.workouts') }));
    expect(screen.getByRole('link', { name: t('nav.workouts') }).getAttribute('aria-current')).toBe('page');
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });
});
