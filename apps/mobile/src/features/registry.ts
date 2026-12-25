// The mobile feature registry (ADR-015, Task 721): the routes of the identity feature that exist in this app, each under
// the feature id and route id (RT-nn, navigation.md) the web registers it under (apps/web/src/app/routes.ts). The path is
// the Expo Router URL; `auth` is who may open it. The route files stay where Expo Router needs them (`app/`); this list
// is the one place that says which feature each belongs to and is checked against the web's ids by
// tests/platform/mobile-registry.test.ts. It is a test manifest: nothing in the app reads MOBILE_ROUTES at runtime. It
// is partial: only the identity routes are registered here; the food, strength, coaching and transfer routes are not
// (see the Task 721 evidence).
export type MobileRoute = {
  id: `RT-${string}`;
  /** The feature the route belongs to, as in apps/web/src/app/features.ts. */
  feature: `F-${string}`;
  path: string;
  auth: 'signedIn' | 'signedOut' | 'any';
};

export const PRIVACY_PATH = '/privacy';
export const ABOUT_PATH = '/about';

export const MOBILE_ROUTES: ReadonlyArray<MobileRoute> = [
  { id: 'RT-01', feature: 'F-001', path: '/', auth: 'signedOut' },
  { id: 'RT-02', feature: 'F-001', path: '/sign-in', auth: 'signedOut' },
  { id: 'RT-03', feature: 'F-001', path: '/account', auth: 'signedIn' },
  { id: 'RT-33', feature: 'F-001', path: '/consent', auth: 'signedIn' },
  // SCR-058 privacy notice and SCR-059 About: open signed in and signed out.
  { id: 'RT-34', feature: 'F-001', path: PRIVACY_PATH, auth: 'any' },
  { id: 'RT-35', feature: 'F-001', path: ABOUT_PATH, auth: 'any' },
];
