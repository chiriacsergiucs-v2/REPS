// The address the app was opened at, as the backend door reads it (ADR-007 R-03): a link from the sign-in email opens
// the app through its `reps://` scheme with the session tokens in the fragment. A pure function over the URL text.
import type { LaunchLocation } from '@reps/backend';

/** Splits `scheme://host/path?query#fragment` into the fragment, the path and the query; the fragment keeps its `#`. */
export function parseLaunchUrl(url: string): LaunchLocation {
  const hashAt = url.indexOf('#');
  const hash = hashAt === -1 ? '' : url.slice(hashAt);
  const beforeHash = hashAt === -1 ? url : url.slice(0, hashAt);
  const searchAt = beforeHash.indexOf('?');
  const search = searchAt === -1 ? '' : beforeHash.slice(searchAt);
  const beforeSearch = searchAt === -1 ? beforeHash : beforeHash.slice(0, searchAt);
  const pathAt = beforeSearch.indexOf('://');
  const afterScheme = pathAt === -1 ? beforeSearch : beforeSearch.slice(pathAt + 3);
  const slash = afterScheme.indexOf('/');
  return { hash, search, pathname: slash === -1 ? '/' : afterScheme.slice(slash) };
}
