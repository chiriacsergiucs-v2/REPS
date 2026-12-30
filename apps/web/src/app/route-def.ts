// A mounted route (navigation.md); kept apart so the per-domain route lists import no cycle.
export type RouteDef = {
  id: `RT-${string}`;
  /** Pattern with `:param` segments. */
  pattern: string;
  /**
   * Deny by default (Question 59): a route renders without a session only when it says so. `public` is a static page or
   * a published-only view (Task 426): it renders without waiting for the session, and its screen reads no private data.
   * A public route is written inside its feature constant's branch, like every other (T-201).
   */
  auth: 'signedIn' | 'signedOut' | 'any' | 'public';
};
