// Task 775: a malformed percent escape matches no route instead of throwing.
import { describe, expect, test } from 'vitest';
import { matchRoute } from '../../apps/web/src/app/routes.ts';

const routes = [{ id: 'RT-X', pattern: '/mancare/:day', auth: 'signedIn' }] as never;

describe('matchRoute and malformed escapes', () => {
  test.each(['/mancare/%', '/mancare/%E0%A4%A', '/mancare/%zz'])('%s matches no route', (path) => {
    expect(matchRoute(path)).toBeNull();
    expect(matchRoute(path, routes)).toBeNull();
  });

  test('a valid escape is decoded', () => {
    expect(matchRoute('/mancare/%C8%99', routes)?.params).toEqual({ day: 'ș' });
  });
});
