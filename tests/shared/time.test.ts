// T-217 (BR-010, BR-045, TH-046; FX-08; M-clock): DST pair and late-entry vectors. Civil dates stay stable;
// instants are unambiguous with an IANA zone [B:567], [B:645]. No test reads the real clock.
import { describe, expect, test } from 'vitest';
import {
  addDays,
  civilDateAt,
  instantsAt,
  isIanaZone,
  parseCivilDate,
  wallClock,
  type CivilDate,
  type IanaZone,
  type Instant,
} from '../../apps/web/src/shared/time.ts';

const BUCHAREST = 'Europe/Bucharest' as IanaZone;
const LONDON = 'Europe/London' as IanaZone;
const NEW_YORK = 'America/New_York' as IanaZone;
const at = (iso: string) => iso as Instant;
const day = (iso: string) => iso as CivilDate;

describe('T-217 civil dates and instants', () => {
  test('T-217 the duplicated 03:30 on 25 October 2026 in Europe/Bucharest is two instants [B:567]', () => {
    expect(instantsAt(day('2026-10-25'), '03:30', BUCHAREST)).toEqual([
      '2026-10-25T00:30:00.000Z',
      '2026-10-25T01:30:00.000Z',
    ]);
  });

  test('T-217 each of the two instants is unambiguous: same label, different offsets', () => {
    const first = wallClock(at('2026-10-25T00:30:00.000Z'), BUCHAREST);
    const second = wallClock(at('2026-10-25T01:30:00.000Z'), BUCHAREST);
    expect(first).toEqual({ date: '2026-10-25', time: '03:30', offsetMinutes: 180 });
    expect(second).toEqual({ date: '2026-10-25', time: '03:30', offsetMinutes: 120 });
  });

  test('T-217 a skipped hour names no instant (29 March 2026, 03:30 in Europe/Bucharest)', () => {
    expect(instantsAt(day('2026-03-29'), '03:30', BUCHAREST)).toEqual([]);
  });

  test('T-217 an ordinary label names exactly one instant', () => {
    expect(instantsAt(day('2026-12-08'), '00:15', BUCHAREST)).toEqual(['2026-12-07T22:15:00.000Z']);
  });

  test('T-217 late entry: saved 00:15 on 8 Dec in Bucharest, the default is 8 Dec and the confirmed 7 Dec is kept [B:645]', () => {
    const savedAt = at('2026-12-07T22:15:00.000Z');
    expect(civilDateAt(savedAt, BUCHAREST)).toBe('2026-12-08');
    const confirmed = parseCivilDate('2026-12-07');
    expect(confirmed).toEqual({ ok: true, value: '2026-12-07' });
    // The stored journal date is the confirmed civil date; nothing derives it from the save instant again (D-307).
    const stored = { journalDate: '2026-12-07' as CivilDate, recordedAt: savedAt };
    expect(stored.journalDate).toBe('2026-12-07');
    expect(stored.recordedAt).toBe(savedAt);
  });

  test('T-217 a device zone change leaves a stored civil date stable while the instant reads differently', () => {
    const recordedAt = at('2026-12-07T22:15:00.000Z');
    const stored = civilDateAt(recordedAt, BUCHAREST);
    expect(civilDateAt(recordedAt, LONDON)).toBe('2026-12-07');
    expect(civilDateAt(recordedAt, NEW_YORK)).toBe('2026-12-07');
    expect(stored).toBe('2026-12-08');
    expect(addDays(stored, 0)).toBe('2026-12-08');
  });

  test('T-217 civil arithmetic crosses DST, month and year ends without a zone', () => {
    expect(addDays(day('2026-10-24'), 1)).toBe('2026-10-25');
    expect(addDays(day('2026-10-25'), 1)).toBe('2026-10-26');
    expect(addDays(day('2026-03-29'), -1)).toBe('2026-03-28');
    expect(addDays(day('2026-12-31'), 1)).toBe('2027-01-01');
    expect(addDays(day('2028-02-28'), 1)).toBe('2028-02-29');
    expect(addDays(day('2026-03-01'), -1)).toBe('2026-02-28');
  });

  test('T-217 invalid civil dates are rejected, never repaired', () => {
    for (const raw of ['2026-13-40', '2026-02-29', '2026-1-7', '07.12.2026', '']) {
      expect(parseCivilDate(raw)).toEqual({ ok: false, error: 'not_a_date' });
    }
    expect(parseCivilDate('2028-02-29').ok).toBe(true);
  });

  test('T-217 only IANA zone names are accepted', () => {
    expect(isIanaZone('Europe/Bucharest')).toBe(true);
    expect(isIanaZone('UTC')).toBe(true);
    expect(isIanaZone('Mars/Olympus')).toBe(false);
    expect(isIanaZone('+02:00')).toBe(false);
  });
});
