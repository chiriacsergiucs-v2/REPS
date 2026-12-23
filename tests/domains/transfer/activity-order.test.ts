// Rows 88 and 89 (Tasks 276, 277): the pure rules behind the activity preview and the preferred-source order.
import { describe, expect, test } from 'vitest';
import {
  activitySources,
  newActivities,
  orderActivities,
  previewActivities,
  type FitActivity,
  type StoredActivity,
} from '@reps/domain-transfer/model';

const record = (sourceRef: string) => ({ sourceRef }) as FitActivity;
const stored = (id: string, source: string, startedAt: string) => ({ id, source, startedAt }) as StoredActivity;

describe('previewActivities and newActivities', () => {
  test('a record already held, or repeated in the file, is a duplicate and is left out of the batch', () => {
    const rows = previewActivities([record('a'), record('b'), record('b')], [{ sourceRef: 'a' }]);
    expect(rows.map((r) => r.duplicate)).toEqual([true, false, true]);
    expect(newActivities(rows).map((a) => a.sourceRef)).toEqual(['b']);
  });
  test('an empty file and an empty held list give empty results', () => {
    expect(previewActivities([], [])).toEqual([]);
    expect(newActivities([])).toEqual([]);
  });
});

describe('orderActivities', () => {
  const list = [
    stored('1', 'garmin', '2026-12-01T08:00:00Z'),
    stored('2', 'polar', '2026-12-03T08:00:00Z'),
    stored('3', 'garmin', '2026-12-05T08:00:00Z'),
    stored('4', 'polar', '2026-12-02T08:00:00Z'),
  ];
  const ids = (preferred: string | null) => orderActivities(list, preferred).map((a) => a.id);

  test('no preference is newest first', () => {
    expect(ids(null)).toEqual(['3', '2', '4', '1']);
  });
  test('the preferred source comes first, each group newest first, nothing dropped', () => {
    expect(ids('polar')).toEqual(['2', '4', '3', '1']);
  });
  test('an unknown preferred source changes nothing, and the input is not mutated', () => {
    expect(ids('suunto')).toEqual(['3', '2', '4', '1']);
    expect(list.map((a) => a.id)).toEqual(['1', '2', '3', '4']);
  });
  test('activitySources names each source once in first-seen order', () => {
    expect(activitySources(list)).toEqual(['garmin', 'polar']);
  });
});
