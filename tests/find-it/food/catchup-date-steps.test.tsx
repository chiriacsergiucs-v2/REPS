// Audit 2026-12-24 P5-01, food day: a date step keeps the screen and the focus, "Azi" moves it to the heading, and a
// date typed in the picker is held until Enter or leaving the field.
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/food.ts';

describe.each(WIDTHS)('SCR-011 date steps at %i px', (width) => {
  const open = () => renderApp({ route: '/mancare/2026-12-01', width, account: CLIENT, data: { food: fakeFood() } });
  const picker = () => screen.getByLabelText(t('date.pick')) as HTMLInputElement;

  test('a step leaves the same button focused on the same screen; "Azi" focuses the heading', async () => {
    const { user } = open();
    await screen.findByText(t('food.day.empty'));
    const heading = screen.getByRole('heading', { level: 1, name: t('food.day.title') });
    const next = screen.getByRole('button', { name: t('date.nextDay') });
    await user.click(next);
    await waitFor(() => expect(window.location.pathname).toBe('/mancare/2026-12-02'));
    await screen.findByText(t('food.day.empty'));
    expect(screen.getByRole('heading', { level: 1, name: t('food.day.title') })).toBe(heading);
    expect(document.activeElement).toBe(next);
    await user.click(screen.getByRole('button', { name: t('date.today') }));
    await waitFor(() => expect(window.location.pathname).toBe('/mancare/2026-12-08'));
    expect(document.activeElement).toBe(heading);
  });

  test.each(['Enter', 'blur'] as const)('a typed date is held while typing and commits on %s', async (commit) => {
    open();
    await screen.findByText(t('food.day.empty'));
    fireEvent.keyDown(picker(), { key: '1' });
    fireEvent.change(picker(), { target: { value: '2026-11-15' } });
    expect(window.location.pathname).toBe('/mancare/2026-12-01');
    expect(picker().value).toBe('2026-11-15');
    if (commit === 'Enter') fireEvent.keyDown(picker(), { key: 'Enter' });
    else fireEvent.blur(picker());
    await waitFor(() => expect(window.location.pathname).toBe('/mancare/2026-11-15'));
  });
});
