// G-075 (D-453): the import draft's reader (the owner's half of the C-PL-03 pattern). A record it cannot read is
// refused (the platform reports it `unreadable` and keeps it); a draft it wrote reads back unchanged.
import { describe, expect, test } from 'vitest';
import {
  parseImportDraft,
  parseSentImport,
  type ImportDraft,
} from '../../apps/web/src/domains/transfer/model/index.ts';
import type { AccountId, Uuid } from '../../apps/web/src/shared/ids.ts';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const draft: ImportDraft = {
  accountId: A,
  file: { name: 'antrenamente.csv', text: '12.11.2026;Genuflexiuni;60;kg;5\n', fingerprint: 'ab12' },
  format: { delimiter: 'semicolon', dateOrder: 'dmy', decimalMark: 'comma' },
  mapping: {
    date: 0,
    exercise: 1,
    load: 2,
    reps: 4,
    unitSource: 'column',
    unitColumn: 3,
    unitFixed: null,
    setOrder: null,
    session: null,
  },
  links: {
    Genuflexiuni: { kind: 'existing', exerciseId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid },
    Fandări: { kind: 'new' },
  },
  fixes: { 3: { reps: 8, importAnyway: true } },
};

describe('parseImportDraft', () => {
  test('a draft reads back unchanged through a structured clone (what IndexedDB stores)', () => {
    expect(parseImportDraft(structuredClone(draft) as unknown as Record<string, unknown>)).toEqual(draft);
  });

  test('a draft keeps the header choice (G-074)', () => {
    const withHeader = { ...draft, format: { ...draft.format, headerRow: true } };
    expect(parseImportDraft(structuredClone(withHeader) as unknown as Record<string, unknown>)).toEqual(withHeader);
  });

  test('a draft with no format chosen yet is readable (nothing is preselected, BR-038)', () => {
    const early = { ...draft, format: { delimiter: null, dateOrder: null, decimalMark: null } };
    expect(parseImportDraft(early as unknown as Record<string, unknown>)).toEqual(early);
  });

  test.each([
    ['no file', { ...draft, file: null }],
    ['file text not a string', { ...draft, file: { ...draft.file, text: 7 } }],
    ['unknown delimiter', { ...draft, format: { ...draft.format, delimiter: 'pipe' } }],
    ['a header choice that is not a boolean', { ...draft, format: { ...draft.format, headerRow: 'yes' } }],
    ['a negative column index', { ...draft, mapping: { ...draft.mapping, load: -1 } }],
    ['an unknown fixed unit', { ...draft, mapping: { ...draft.mapping, unitFixed: 'stone' } }],
    ['links not a record', { ...draft, links: [] }],
    ['a link without a kind', { ...draft, links: { x: {} } }],
    ['fixes not a record', { ...draft, fixes: 'x' }],
    ['no account', { ...draft, accountId: undefined }],
  ])('a record with %s is refused', (_name, raw) => {
    expect(parseImportDraft(raw as unknown as Record<string, unknown>)).toBeNull();
  });
});

describe('parseImportDraft load reading (G-136)', () => {
  test('a load reading reads back unchanged', () => {
    const d = { ...draft, loadReading: { kind: 'perSide', bar: '20', collars: '5' } };
    expect(parseImportDraft(structuredClone(d) as unknown as Record<string, unknown>)).toEqual(d);
  });

  test('a draft saved without one is still readable', () => {
    expect(parseImportDraft(structuredClone(draft) as unknown as Record<string, unknown>)?.loadReading).toBeUndefined();
  });

  test.each([
    ['an unknown kind', { kind: 'half', bar: '', collars: '' }],
    ['a bar that is not text', { kind: null, bar: 20, collars: '' }],
    ['not a record', 'x'],
  ])('a record with %s is refused', (_name, loadReading) => {
    expect(parseImportDraft({ ...draft, loadReading } as unknown as Record<string, unknown>)).toBeNull();
  });
});

describe('parseSentImport (G-133)', () => {
  const sent = {
    accountId: A,
    summary: {
      batchId: 'bbbbbbbb-0000-4000-8000-000000000001',
      rowCount: 4,
      importedCount: 3,
      duplicateCount: 1,
      possibleDuplicateSkippedCount: 0,
      unresolvedCount: 0,
      needsConfirmationCount: 0,
      sessionIds: ['cccccccc-0000-4000-8000-000000000001'],
      unresolvedLabels: ['Fandări'],
    },
  };

  test('a kept result reads back unchanged through a structured clone', () => {
    expect(parseSentImport(structuredClone(sent) as unknown as Record<string, unknown>)).toEqual(sent);
  });

  test.each([
    ['no account', { ...sent, accountId: undefined }],
    ['no summary', { ...sent, summary: null }],
    ['a count that is not a number', { ...sent, summary: { ...sent.summary, rowCount: '4' } }],
    ['session ids that are not a list', { ...sent, summary: { ...sent.summary, sessionIds: 'x' } }],
    ['labels that are not text', { ...sent, summary: { ...sent.summary, unresolvedLabels: [1] } }],
    ['no batch id', { ...sent, summary: { ...sent.summary, batchId: undefined } }],
  ])('a record with %s is refused', (_name, raw) => {
    expect(parseSentImport(raw as unknown as Record<string, unknown>)).toBeNull();
  });
});
