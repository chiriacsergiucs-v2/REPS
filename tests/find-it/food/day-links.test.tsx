// The food day links to the weekly meal plan (SCR-082), own foods (SCR-072), the nutrition report (SCR-064) and the
// nutrient analysis (SCR-067), which had no in-app way in.
import { screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { tPlan } from '@reps/i18n/food-plan';
import { CLIENT, renderApp } from '../setup.tsx';
import '../modules/food.ts';

describe('SCR-011 links', () => {
  test.each([
    [tPlan('food.plan.title'), '/mancare/plan'],
    [t('food.personal.title'), '/mancare/alimente-proprii'],
    [t('food.report.title'), '/mancare/raport'],
    [t('food.analysis.title'), '/mancare/analiza'],
  ])('%s', async (name, path) => {
    renderApp({ route: '/mancare/2026-12-07', account: CLIENT });
    const link = await screen.findByRole('link', { name });
    expect(link.getAttribute('href')?.endsWith(path)).toBe(true);
  });
});
