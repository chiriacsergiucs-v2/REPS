// The trainer-home types (F-098, ADR-033, Tasks 759; data of Tasks 761 and 762). Its own module so a bundle that needs only the default
// types does not carry these (start bundle, D-481). Each type has one row in `private.dashboard_widget_types`.
import type { PinnedCategory, WidgetRegistry, WidgetSpec } from './dashboard-core.ts';

/** SCR-069's My clients list (Task 761; F-098, F-090): the accepted clients as CMP-161 rows, large by default. */
export const MY_CLIENTS: WidgetSpec = {
  type: 'my_clients',
  surface: 'trainer_home',
  feature: 'F-090',
  sizes: ['L', 'M'],
  removable: true,
  singleton: true,
  inDefault: true,
};

/** SCR-069's Pending invitations (Task 762; F-067): the count of invitations still waiting, small, in the default. */
export const PENDING_INVITATIONS: WidgetSpec = {
  type: 'pending_invitations',
  surface: 'trainer_home',
  feature: 'F-067',
  sizes: ['S'],
  removable: true,
  singleton: true,
  inDefault: true,
};

/** Weekly tag filter (Task 762; F-090): the clients' weekly tags and the filter by tag (Task 342). */
export const WEEKLY_TAGS: WidgetSpec = {
  type: 'weekly_tags',
  surface: 'trainer_home',
  feature: 'F-090',
  sizes: ['M', 'L'],
  removable: true,
  singleton: true,
  inDefault: false,
};

/** A pinned-client widget: it names one relationship by id only (AC-F098-12); several may be pinned, one per client. */
const pinned = (
  type: string,
  feature: string,
  sizes: WidgetSpec['sizes'],
  category: PinnedCategory | null,
): WidgetSpec => ({
  type,
  surface: 'trainer_home',
  feature,
  sizes,
  removable: true,
  singleton: false,
  inDefault: false,
  configKeys: ['relationshipId'],
  pinned: { configKey: 'relationshipId', category },
});

export const PINNED_CLIENT = /* @__PURE__ */ pinned('pinned_client', 'F-090', ['S'], null);
export const CLIENT_LAST_SESSION = /* @__PURE__ */ pinned('client_last_session', 'F-090', ['M'], 'workouts');
export const CLIENT_FOOD_TODAY = /* @__PURE__ */ pinned('client_food_today', 'F-090', ['M', 'L'], 'nutrition');
export const CLIENT_PREP_NOTE = /* @__PURE__ */ pinned('client_prep_note', 'F-068', ['S', 'M'], null);
export const CLIENT_GOAL = /* @__PURE__ */ pinned('client_goal', 'F-093', ['S'], 'nutrition');

/** Every trainer-home type, in catalogue order. */
export const TRAINER_SPECS: WidgetRegistry = [
  MY_CLIENTS,
  PENDING_INVITATIONS,
  WEEKLY_TAGS,
  PINNED_CLIENT,
  CLIENT_LAST_SESSION,
  CLIENT_FOOD_TODAY,
  CLIENT_PREP_NOTE,
  CLIENT_GOAL,
];
