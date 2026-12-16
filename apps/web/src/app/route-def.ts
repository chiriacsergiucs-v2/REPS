// A mounted route (navigation.md); kept apart so the per-domain route lists import no cycle.
export type RouteDef = {
  id: `RT-${string}`;
  /** Pattern with `:param` segments. */
  pattern: string;
  auth: 'signedIn' | 'signedOut' | 'any';
};
