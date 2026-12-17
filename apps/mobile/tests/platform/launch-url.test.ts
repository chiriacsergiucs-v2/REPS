// Task 715 (D-729 catch-up for Task 705): parseLaunchUrl splits the address the app was opened at (ADR-007 R-03).
import { parseLaunchUrl } from '../../src/platform/launch-url.ts';

describe('parseLaunchUrl', () => {
  it('keeps the fragment with its # for a ritm:// sign-in link, with an empty search and the path /', () => {
    expect(parseLaunchUrl('ritm://#access_token=a.b.c&refresh_token=r')).toEqual({
      hash: '#access_token=a.b.c&refresh_token=r',
      search: '',
      pathname: '/',
    });
  });

  it('splits a path, a query and a fragment', () => {
    expect(parseLaunchUrl('ritm://host/journal/day?date=2026-12-17&x=1#frag')).toEqual({
      hash: '#frag',
      search: '?date=2026-12-17&x=1',
      pathname: '/journal/day',
    });
  });

  it('gives empty hash and search and a path from the text when there is no #, no ? and no ://', () => {
    expect(parseLaunchUrl('/journal')).toEqual({ hash: '', search: '', pathname: '/journal' });
    expect(parseLaunchUrl('plain')).toEqual({ hash: '', search: '', pathname: '/' });
  });

  it('reads a ? inside the fragment as part of the fragment, not as a query', () => {
    const location = parseLaunchUrl('ritm://h/p#a=b?c=d');
    expect(location.hash).toBe('#a=b?c=d');
    expect(location.search).toBe('');
    expect(location.pathname).toBe('/p');
  });

  it('is the shape the backend door reads: hash, search and pathname strings only', () => {
    const location = parseLaunchUrl('ritm://#access_token=t&refresh_token=u');
    expect(Object.keys(location).sort()).toEqual(['hash', 'pathname', 'search']);
    expect(new URLSearchParams(location.hash.slice(1)).get('access_token')).toBe('t');
  });
});
