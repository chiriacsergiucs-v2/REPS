// Health consent status (WP-065; T-293; AC-F001-05, AC-F001-07; D-494): the latest record decides the status, and the
// gate covers the journal routes only.
import { describe, expect, test } from 'vitest';
import { isJournalPath } from '../../../apps/web/src/app/HealthConsent.tsx';
import { consentStatus, latestConsent, type HealthConsent } from '../../../apps/web/src/domains/identity/index.ts';
import type { Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';

const record = (givenAt: string, withdrawnAt: string | null = null): HealthConsent => ({
  id: crypto.randomUUID() as Uuid,
  textVersion: 'ro-2026-12-24',
  givenAt: givenAt as Instant,
  withdrawnAt: withdrawnAt as Instant | null,
});

describe('T-293 consent status', () => {
  test('no record is none', () => {
    expect(consentStatus(latestConsent([]))).toBe('none');
  });

  test('a current record is given; a withdrawn latest record is withdrawn', () => {
    expect(consentStatus(latestConsent([record('2026-12-01T09:00:00.000Z')]))).toBe('given');
    expect(consentStatus(latestConsent([record('2026-12-01T09:00:00.000Z', '2026-12-05T09:00:00.000Z')]))).toBe(
      'withdrawn',
    );
  });

  test('a consent given again after a withdrawal is the latest record and reads as given', () => {
    const old = record('2026-12-01T09:00:00.000Z', '2026-12-05T09:00:00.000Z');
    const again = record('2026-12-06T09:00:00.000Z');
    expect(latestConsent([again, old])).toBe(again);
    expect(consentStatus(latestConsent([old, again]))).toBe('given');
  });

  test('the gate covers Progres, which shows journal data (T14)', () => {
    expect(isJournalPath('/progres')).toBe(true);
  });

  test('the gate covers the journal, food, workouts and the import, not the account or connections', () => {
    for (const path of ['/jurnal', '/mancare', '/mancare/2026-12-08', '/antrenamente/activ', '/cont/import']) {
      expect(isJournalPath(path)).toBe(true);
    }
    for (const path of ['/cont', '/cont/acord', '/cont/export', '/conexiuni', '/autentificare', '/mancarea']) {
      expect(isJournalPath(path)).toBe(false);
    }
  });
});
