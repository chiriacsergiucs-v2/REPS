// What a failed note or comment send means for the next press (BR-019, AC-F022-05, RV3-016), web and phone.
import { describe, expect, test } from 'vitest';
import { failedSend } from '@reps/domain-coaching';

describe('failedSend', () => {
  test.each([
    ['unconfirmed', false, 'unconfirmed'],
    ['unconfirmed', true, 'unconfirmed'],
    ['unauthenticated', false, 'held'],
    ['unauthenticated', true, 'held'],
    ['offline', true, 'held'],
    ['storage_unavailable', true, 'held'],
    ['offline', false, 'refused'],
    ['storage_unavailable', false, 'refused'],
    ['invalid', true, 'refused'],
    ['consent_required', true, 'refused'],
    ['operation_conflict', false, 'refused'],
  ])('%s after unconfirmed=%s is %s', (kind, was, expected) => {
    expect(failedSend(kind, was)).toBe(expected);
  });
});
