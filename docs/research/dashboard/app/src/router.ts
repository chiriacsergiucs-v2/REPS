// Hash routing: the site is static (GitHub Pages serves the app's 404.html for unknown paths, which is the Reps app),
// so every dashboard location lives after '#/'. Routes: #/ (home), #/competitori, #/propuneri, #/drum, #/decizii,
// #/incredere, and #/<id> for any entity (PF-001, PT-001, CAT-001, PM-01, PA-001, PO-001, PRK-001, ED-01, RAW-SRL-001),
// #/linie/<n> for a research line, #/capitol/<n> for a chapter, #/decizii/<order> for one decision. Filters travel in
// the query part of the hash (#/propuneri?scope=selected). A hash without the leading '/' (#main, #tasks) is an
// in-page anchor: the browser scrolls to it and the route does not change.
import { useEffect, useState } from 'react';

export type Route = { path: string; params: URLSearchParams };

export const isRouteHash = (hash: string): boolean => hash === '' || hash === '#' || hash.startsWith('#/');

export function parseHash(hash: string): Route {
  const raw = isRouteHash(hash) ? hash.replace(/^#/, '') || '/' : '/';
  const [path, query = ''] = raw.split('?') as [string, string?];
  return { path, params: new URLSearchParams(query) };
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseHash(window.location.hash));
  useEffect(() => {
    const onHash = () => {
      if (isRouteHash(window.location.hash)) setRoute(parseHash(window.location.hash));
    };
    // Back and Forward between pushState entries fire popstate; hashchange alone is not guaranteed there.
    window.addEventListener('hashchange', onHash);
    window.addEventListener('popstate', onHash);
    // The hash may have changed between the first render and this subscription: read it again.
    onHash();
    return () => {
      window.removeEventListener('hashchange', onHash);
      window.removeEventListener('popstate', onHash);
    };
  }, []);
  return route;
}

export const to = (path: string, params?: Record<string, string>): string => {
  const q = params
    ? Object.entries(params)
        .filter(([, v]) => v !== '')
        .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`)
        .join('&')
    : '';
  return `#${path}${q ? `?${q}` : ''}`;
};

/** Replace the query of the current hash without adding a history entry (filters, sort). */
export function replaceParams(params: Record<string, string>): void {
  const { path } = parseHash(window.location.hash);
  window.history.replaceState(null, '', to(path, params));
  window.dispatchEvent(new HashChangeEvent('hashchange'));
}
