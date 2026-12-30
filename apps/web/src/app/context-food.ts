// The food context every food screen and the journal's food section (SCR-010) get (FLOW 12). Kept apart from
// screens-food.tsx so the journal, in the start chunk, does not load the food route chunk (G-092).
import { useMemo } from 'react';
import type { FoodContext, FoodNav } from '../domains/food/index.ts';
import { deviceZone } from '@reps/shared/time';
import { FOOD_PATHS } from './routes-food.ts';
import { href, useRouter } from './router.tsx';
import { useOnlineStatus, useServices } from './services.tsx';
import { useToday } from './use-today.ts';

function withDayAndMeal(path: string, params: { date?: string; meal?: string }): string {
  const query = new URLSearchParams();
  if (params.date) query.set('data', params.date);
  if (params.meal) query.set('masa', params.meal);
  const text = query.toString();
  return text ? `${path}?${text}` : path;
}

/** The services and links every food screen needs; null until the account is known (the guard waits for it). */
export function useFoodContext(): FoodContext | null {
  const { account, data, now } = useServices();
  const { navigate } = useRouter();
  const online = useOnlineStatus();
  // The device's zone (D-306, D-307: only the default date depends on it; a stored date never does).
  const zone = useMemo(() => deviceZone(), []);
  // The default date (D-306); read again when the app comes back to the front.
  const today = useToday(now, zone);
  const nav = useMemo<FoodNav>(
    () => ({
      day: (date) => `${FOOD_PATHS.food}/${date}`,
      entry: (id) => `${FOOD_PATHS.entry}/${id}`,
      edit: (id) => `${FOOD_PATHS.entry}/${id}/editeaza`,
      add: (params = {}) => {
        const query = new URLSearchParams();
        if (params.date) query.set('data', params.date);
        if (params.copy) query.set('copiaza', params.copy);
        if (params.replace) query.set('inlocuieste', params.replace);
        if (params.meal) query.set('masa', params.meal);
        const text = query.toString();
        return text ? `${FOOD_PATHS.add}?${text}` : FOOD_PATHS.add;
      },
      search: (params = {}) => withDayAndMeal(FOOD_PATHS.search, params),
      scan: (params = {}) => withDayAndMeal(FOOD_PATHS.scan, params),
      energy: (date) => (date ? `${FOOD_PATHS.energy}?data=${date}` : FOOD_PATHS.energy),
      meals: (date) => (date ? `${FOOD_PATHS.meals}?data=${date}` : FOOD_PATHS.meals),
      routines: (itemId) => (itemId ? `${FOOD_PATHS.routines}?rutina=${itemId}` : FOOD_PATHS.routines),
      goals: () => FOOD_PATHS.goals,
      href,
      go: (path, options) => navigate(path, options),
      // UI-D22: back when the previous entry is the parent, otherwise replace with the parent; never push.
      back: (parent) => {
        const state = window.history.state as { repsPrev?: string } | null;
        if (state?.repsPrev === parent) window.history.back();
        else navigate(parent, { replace: true });
      },
    }),
    [navigate],
  );
  if (!account) return null;
  return { data: data.food, accountId: account.id, nav, today, zone, online, now };
}
