// SCR-010 links to the weekly summary (SCR-063) and history (SCR-065), which had no in-app way in (audit S36, S38).
import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/home.ts';
import '../modules/food.ts';
import '../modules/strength.ts';

describe('SCR-010 links', () => {
  test.each([
    [t('weekly.title'), '/saptamana'],
    [t('charts.title'), '/istoric'],
  ])('%s', async (name, path) => {
    renderApp({ route: '/jurnal', account: CLIENT });
    const link = await screen.findByRole('link', { name });
    expect(link.getAttribute('href')?.endsWith(path)).toBe(true);
  });
});
