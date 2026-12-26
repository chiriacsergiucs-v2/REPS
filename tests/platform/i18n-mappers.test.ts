// Audit B037 P4-46: the consent and activity text mappers that moved to @reps/i18n.
import { describe, expect, test } from 'vitest';
import { formatDay, formatDuration, formatKcal, formatMetres, formatStart, reissueText, t } from '@reps/i18n';
import type { Decimal } from '@reps/shared/decimal';

describe('P4-46 mappers', () => {
  test('dates use ro-RO and an unreadable start is empty', () => {
    expect(formatDay('2026-12-08T12:00:00Z')).toBe('8 dec.');
    expect(formatStart('2026-12-08T12:00:00Z')).toContain('8 dec. 2026');
    expect(formatStart('x')).toBe('');
  });

  test('duration picks seconds, minutes or hours', () => {
    expect(formatDuration(null)).toBe('');
    expect(formatDuration(59)).toBe(t('activitySource.duration.s', { s: '59' }));
    expect(formatDuration(60)).toBe(t('activitySource.duration.m', { m: '1' }));
    expect(formatDuration(3720)).toBe(t('activitySource.duration.hm', { h: '1', m: '2' }));
  });

  test('metres, kcal and reissue counts', () => {
    expect(formatMetres(null)).toBe('');
    expect(formatMetres('1.5' as Decimal)).toBe(t('activitySource.unit.m', { v: '1,5' }));
    expect(formatKcal('200' as Decimal)).toBe(t('activitySource.unit.kcal', { v: '200' }));
    expect(reissueText(1)).toBe(t('pending.reissues.one', { n: '1' }));
    expect(reissueText(3)).toBe(t('pending.reissues.few', { n: '3' }));
    expect(reissueText(20)).toBe(t('pending.reissues.other', { n: '20' }));
  });
});
