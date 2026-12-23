// The whole-journal export file (C-TR-19, Task 908): one JSON list per table, values as stored, and the empty check.
import { describe, expect, test } from 'vitest';
import type { CivilDate } from '@reps/shared/time';
import { formatJournalExport, journalIsEmpty } from '@reps/domain-transfer/model';

const TODAY = '2026-12-08' as CivilDate;

describe('whole-journal export file', () => {
  test('no table, or only empty tables, is an empty journal; one row anywhere is not', () => {
    expect(journalIsEmpty({ tables: {} })).toBe(true);
    expect(journalIsEmpty({ tables: { food_entries: [], workout_sets: [] } })).toBe(true);
    expect(journalIsEmpty({ tables: { food_entries: [], workout_sets: [{ reps: 8 }] } })).toBe(false);
  });

  test('the file is dated JSON with a final newline; decimals stay text and names keep their characters', () => {
    const journal = { tables: { food_entries: [{ food_name: 'Pâine "de casă" 🍞', energy_value: '90.50' }], x: [] } };
    const file = formatJournalExport(journal, TODAY);
    expect(file.fileName).toBe('reps-jurnal-2026-12-08.json');
    expect(file.text.endsWith('}\n')).toBe(true);
    expect(JSON.parse(file.text)).toEqual(journal);
    expect(file.text).toContain('"energy_value": "90.50"');
  });
});
