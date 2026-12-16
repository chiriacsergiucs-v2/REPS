// transfer import model (WP-060, WP-063, WP-064; S1 unit): RFC 4180 parsing and UTF-8 (C-TR-01), the confirmed-format
// interpretation (C-TR-02), fingerprints (C-TR-03), exact-name links (C-TR-09), the preview statuses (C-TR-05), the
// import payload (C-TR-06, D-333) and the barbell total (BR-035). Vectors are TV-024, TV-025, TV-017 and TV-018 of
// docs/flow-03/business-rules.md; each test name carries its T id.
import { describe, expect, test } from 'vitest';
import { normalizeExerciseName, type Exercise } from '../../apps/web/src/domains/strength/index.ts';
import {
  applyLoadInterpretation,
  applyRowFix,
  buildImportPayload,
  buildImportPreview,
  countStatuses,
  exerciseNameKey,
  fingerprintRow,
  interpretRows,
  parseCsv,
  parseDateCell,
  parseNumberCell,
  reconstructBarbellTotal,
  ROW_STATUSES,
  suggestExactMatches,
  type ColumnMapping,
  type CsvFormat,
  type Delimiter,
  type ExerciseLinks,
  type PreviewRow,
  type RawTable,
} from '../../apps/web/src/domains/transfer/index.ts';
import {
  EMPTY_LOAD_DRAFT,
  resetWizard,
  stepReady,
  updateWizard,
  wizardState,
} from '../../apps/web/src/domains/transfer/ui/wizard.ts';
import type { Decimal } from '../../apps/web/src/shared/decimal.ts';
import type { Uuid } from '../../apps/web/src/shared/ids.ts';
import type { CivilDate, IanaZone } from '../../apps/web/src/shared/time.ts';

const bytes = (text: string) => new TextEncoder().encode(text);
const table = (text: string, delimiter: Delimiter): RawTable => {
  const parsed = parseCsv(bytes(text), delimiter);
  if (!parsed.ok) throw new Error('fixture does not parse');
  return parsed.value;
};
const MAP: ColumnMapping = { date: 0, exercise: 1, load: 2, unit: { column: 3 }, reps: 4 };
const DAY_FIRST: CsvFormat = { delimiter: 'semicolon', dateOrder: 'dmy', decimalMark: 'comma' };
const ROW_ID = '00000000-0000-4000-8000-0000000000e1' as Uuid;

describe('C-TR-01 parseCsv (RFC 4180, UTF-8)', () => {
  test('T-109 quoted fields keep delimiters, doubled quotes and line breaks as text; CRLF, LF and BOM', () => {
    const parsed = parseCsv(bytes('﻿a;"b;c";"say ""hi"""\r\n"multi\nline";x;\n\n'), 'semicolon');
    expect(parsed).toEqual({
      ok: true,
      value: {
        rows: [
          ['a', 'b;c', 'say "hi"'],
          ['multi\nline', 'x', ''],
        ],
        lines: [1, 2],
      },
    });
  });

  test('T-109 each delimiter splits only on its own character', () => {
    expect(table('a,b;c\td', 'comma').rows).toEqual([['a', 'b;c\td']]);
    expect(table('a,b;c\td', 'semicolon').rows).toEqual([['a,b', 'c\td']]);
    expect(table('a,b;c\td', 'tab').rows).toEqual([['a,b;c', 'd']]);
  });

  test('T-117 TH-033 a non-UTF-8 file, a binary file and an unclosed quote cannot be read as CSV', () => {
    const invalid = (code: string) => ({ ok: false, error: { kind: 'invalid', field: 'file', code } });
    expect(parseCsv(new Uint8Array([0x44, 0x61, 0x74, 0xe3, 0x0a]), 'comma')).toEqual(invalid('not_utf8'));
    expect(parseCsv(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'comma')).toEqual(
      invalid('not_utf8'),
    );
    expect(parseCsv(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00, 0x00]), 'comma')).toEqual(invalid('binary'));
    expect(parseCsv(bytes('a,"b\n'), 'comma')).toEqual(invalid('unclosed_quote'));
  });

  test('T-117 TH-023 HTML, script and formula cells stay literal text; nothing is evaluated', () => {
    const hostile = '<img src=x onerror=alert(1)>,<script>alert(1)</script>,=HYPERLINK("http://x","y"),+1+1,@SUM(A1)';
    expect(table(hostile, 'comma').rows).toEqual([
      ['<img src=x onerror=alert(1)>', '<script>alert(1)</script>', '=HYPERLINK("http://x"', 'y)', '+1+1', '@SUM(A1)'],
    ]);
  });
});

describe('C-TR-02 interpretRows under the confirmed format (BR-038, BR-039)', () => {
  test('T-109 AC-F023-01 TV-024a, TV-025 day-first dates and the quoted decimal comma "37,5" = 37.5 kg', () => {
    const rows = interpretRows(table('03/04/2026;Ramat cu bara;"37,5";kg;8', 'semicolon'), DAY_FIRST, MAP);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ date: '2026-04-03', load: '37.5', unit: 'kg', reps: 8, status: 'ready' });
  });

  test('T-110 AC-F023-02 TV-024b month-first with a decimal point: 03/04/2026 is 4 March 2026', () => {
    const format: CsvFormat = { delimiter: 'comma', dateOrder: 'mdy', decimalMark: 'point' };
    const [row] = interpretRows(table('03/04/2026,Ramat cu bara,37.5,kg,8', 'comma'), format, MAP);
    expect(row).toMatchObject({ date: '2026-03-04', load: '37.5', status: 'ready' });
    expect(parseDateCell('2026-03-04', 'ymd')).toBe('2026-03-04');
    expect(parseDateCell('2026-02-30', 'ymd')).toBeNull();
    expect(parseDateCell('3 aprilie 2026', 'dmy')).toBeNull(); // text month names go to confirmation (D-333)
  });

  test('G-074 BR-038 "Prima linie este antet": record 1 is not data; rows keep the file line numbers; unchosen, it is a row', () => {
    const text = 'Data;Exercițiul;Greutatea;Unitatea;Repetările\n03/04/2026;Ramat cu bara;"37,5";kg;8';
    const raw = table(text, 'semicolon');
    const withHeader = interpretRows(raw, { ...DAY_FIRST, headerRow: true }, MAP);
    expect(withHeader).toHaveLength(1);
    expect(withHeader[0]).toMatchObject({ rowNumber: 2, date: '2026-04-03', load: '37.5', status: 'ready' });
    for (const format of [DAY_FIRST, { ...DAY_FIRST, headerRow: false }]) {
      const rows = interpretRows(raw, format, MAP);
      expect(rows).toHaveLength(2);
      expect(rows[0]).toMatchObject({ rowNumber: 1, status: 'needs_confirmation' });
    }
  });

  test('T-111 AC-F023-03 TV-024c with no confirmed date order every row needs confirmation and none is imported', () => {
    const rows = interpretRows(
      table('03/04/2026;Ramat cu bara;37,5;kg;8\n04/03/2026;Ramat cu bara;40;kg;6', 'semicolon'),
      { dateOrder: null, decimalMark: 'comma' },
      MAP,
    );
    expect(rows.map((r) => [r.status, r.date, r.problems])).toEqual([
      ['needs_confirmation', null, ['date']],
      ['needs_confirmation', null, ['date']],
    ]);
    const payload = buildImportPayload({
      rows: buildImportPreview(rows, { importedFingerprints: [], loggedOn: [] }, linked),
      links: linked,
      format: DAY_FIRST,
      mapping: MAP,
      fileFingerprint: 'f'.repeat(64),
      zone: 'Europe/Bucharest' as IanaZone,
      newId: ids(),
    });
    expect(payload.sessions).toEqual([]);
    expect(payload.rows.map((r) => r.outcome)).toEqual(['needs_confirmation', 'needs_confirmation']);
    expect(parseNumberCell('37.5', 'comma')).toBeNull();
    expect(parseNumberCell('1.000,5', 'comma')).toBeNull();
    expect(parseNumberCell('-5', 'point')).toBeNull();
    expect(parseNumberCell('007,50', 'comma')).toBe('7.5');
  });

  test('T-112 AC-F023-04 an unknown unit and a unit inside the load cell need confirmation and keep the cells', () => {
    const rows = interpretRows(
      table(
        '03/04/2026;Ramat cu bara;30;kgs?;8\n03/04/2026;Ramat cu bara;37,5 lb;kg;8\n03/04/2026;Ramat;30;LB;8',
        'semicolon',
      ),
      DAY_FIRST,
      MAP,
    );
    expect(rows.map((r) => [r.status, r.problems, r.unit])).toEqual([
      ['needs_confirmation', ['unit'], null],
      ['needs_confirmation', ['load'], 'kg'],
      ['ready', [], 'lb'],
    ]);
    expect(rows[0]?.cells).toEqual(['03/04/2026', 'Ramat cu bara', '30', 'kgs?', '8']);
    const fixed = applyRowFix(rows[0] as PreviewRow, { unit: 'kg' });
    expect(fixed).toMatchObject({ status: 'ready', unit: 'kg', confirmedByClient: true });
  });

  test('D-352 reps must be a whole number ≥ 1; a corrected 0 keeps the row in confirmation', () => {
    const rows = interpretRows(table('03/04/2026;R;30;kg;0\n03/04/2026;R;30;kg;8,5', 'semicolon'), DAY_FIRST, MAP);
    expect(rows.map((r) => r.problems)).toEqual([['reps'], ['reps']]);
    expect(applyRowFix(rows[0] as PreviewRow, { reps: 0 }).status).toBe('needs_confirmation');
    expect(applyRowFix(rows[0] as PreviewRow, { reps: 6 }).status).toBe('ready');
  });
});

const linked: ExerciseLinks = { 'Ramat cu bara': { kind: 'existing', exerciseId: ROW_ID } };
function ids(): () => Uuid {
  let n = 0;
  return () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}` as Uuid;
}

describe('C-TR-03 fingerprintRow and C-TR-09 suggestExactMatches', () => {
  test('T-115 the same file under the same format gives the same fingerprints; values change them', () => {
    const text = '03/04/2026;Ramat cu bara;30;kg;8\n03/04/2026;Ramat cu bara;30;kg;8';
    const a = interpretRows(table(text, 'semicolon'), DAY_FIRST, MAP);
    const b = interpretRows(table(text, 'semicolon'), DAY_FIRST, MAP);
    expect(a.map((r) => r.fingerprint)).toEqual(b.map((r) => r.fingerprint));
    // Two equal sets of one exercise on one day are two rows (set order 1 and 2), not a duplicate of each other.
    expect(a[0]?.fingerprint).not.toBe(a[1]?.fingerprint);
    expect(fingerprintRow({ ...(a[0] as PreviewRow), reps: 9 })).not.toBe(a[0]?.fingerprint);
    expect(fingerprintRow({ ...(a[0] as PreviewRow), exerciseLabel: ' RAMAT CU BARA ' })).toBe(a[0]?.fingerprint);
  });

  test('AC-F023-05 D-333 exact case-insensitive trimmed NFC matches only; the key equals strength C-ST-26', () => {
    const exercises: Exercise[] = [
      { id: ROW_ID, name: 'Ramat cu haltera', revision: 1 },
      { id: '00000000-0000-4000-8000-0000000000e2' as Uuid, name: 'Îndreptări', revision: 1 },
    ];
    expect(suggestExactMatches(['  ramat CU haltera ', 'Îndreptări', 'Ramat cu halteră', 'Ramat'], exercises)).toEqual({
      '  ramat CU haltera ': ROW_ID,
      Îndreptări: '00000000-0000-4000-8000-0000000000e2',
      'Ramat cu halteră': null,
      Ramat: null,
    });
    for (const name of ['  Ramat Cu BARA ', 'Îndreptări', 'Ștergere  dublă']) {
      expect(exerciseNameKey(name)).toBe(normalizeExerciseName(name));
    }
  });
});

describe('C-TR-05 buildImportPreview and the C-TR-06 payload', () => {
  const text = [
    'Data;Exercițiu;Greutate;Unitate;Repetări',
    '01/12/2026;Ramat cu bara;25;kg;8',
    '01/12/2026;Ramat cu bara;27,5;kg;6',
    '05/12/2026;Îndreptări;5;kg;8',
    '05/12/2026;Ramat cu haltera;40;kg;5',
    '07/12/2026;Ramat cu bara;30;kg;8',
  ].join('\n');
  const rows = interpretRows(table(text, 'semicolon'), DAY_FIRST, MAP);
  const links: ExerciseLinks = { ...linked, Îndreptări: { kind: 'new' }, 'Ramat cu haltera': { kind: 'unlinked' } };

  test('T-116 AC-F023-08 a manual set on the same date and exercise makes the row a possible duplicate', () => {
    const candidates = {
      importedFingerprints: [],
      loggedOn: [{ date: '2026-12-07' as CivilDate, exerciseId: ROW_ID }],
    };
    const preview = buildImportPreview(rows, candidates, links);
    expect(preview.map((r) => r.status)).toEqual([
      'needs_confirmation', // the header row
      'ready',
      'ready',
      'ready',
      'unresolved_exercise', // AC-F023-05
      'possible_duplicate',
    ]);
    expect(countStatuses(preview)).toEqual({
      ready: 3,
      needs_confirmation: 1,
      duplicate: 0,
      possible_duplicate: 1,
      unresolved_exercise: 1,
    });
    const confirmed = buildImportPreview(
      rows.map((r) => (r.rowNumber === 6 ? applyRowFix(r, { importAnyway: true }) : r)),
      candidates,
      links,
    );
    expect(confirmed[5]?.status).toBe('ready');
  });

  test('T-115 AC-F023-07 fingerprints already imported are duplicates', () => {
    const preview = buildImportPreview(
      rows,
      { importedFingerprints: rows.map((r) => r.fingerprint), loggedOn: [] },
      links,
    );
    expect(preview.filter((r) => r.status === 'duplicate')).toHaveLength(4);
  });

  test('D-333 D-346 UI-D12 the payload groups ready rows by date, carries the new exercise and every row outcome', () => {
    const preview = buildImportPreview(rows, { importedFingerprints: [], loggedOn: [] }, links);
    const payload = buildImportPayload({
      rows: preview,
      links,
      format: DAY_FIRST,
      mapping: MAP,
      fileFingerprint: 'a'.repeat(64),
      zone: 'Europe/Bucharest' as IanaZone,
      newId: ids(),
    });
    expect(payload.newExercises).toEqual([{ tempId: 'new:0', name: 'Îndreptări' }]);
    expect(
      payload.sessions.map((s) => [s.sessionDate, s.sets.map((x) => [x.position, x.exerciseRef, x.loadValue, x.reps])]),
    ).toEqual([
      [
        '2026-12-01',
        [
          [1, ROW_ID, '25', 8],
          [2, ROW_ID, '27.5', 6],
        ],
      ],
      ['2026-12-05', [[1, 'new:0', '5', 8]]],
      ['2026-12-07', [[1, ROW_ID, '30', 8]]],
    ]);
    expect(payload.sessions.flatMap((s) => s.sets).every((x) => x.excludedFromComparison)).toBe(true);
    expect(payload.rows.map((r) => [r.rowNumber, r.outcome])).toEqual([
      [1, 'needs_confirmation'],
      [2, 'imported'],
      [3, 'imported'],
      [4, 'imported'],
      [5, 'unresolved_exercise'],
      [6, 'imported'],
    ]);
    expect(payload.rows[4]).toMatchObject({ unresolvedLabel: 'Ramat cu haltera' });
    expect(payload.rows[0]).not.toHaveProperty('sourceCells');
    expect(payload.rows[1]?.sourceCells).toEqual(['01/12/2026', 'Ramat cu bara', '25', 'kg', '8']);
  });
});

describe('T-150 BR-035 barbell total B + 2S + K under a confirmed convention', () => {
  test('T-150 TV-017 20 + 2 × 5 + 2 × 2.5 = 35 kg; TV-018 on a 15 kg bar: 30 kg', () => {
    const d = (v: string) => v as Decimal;
    expect(reconstructBarbellTotal({ bar: d('20'), perSide: d('5'), collars: d('5') })).toEqual({
      ok: true,
      value: '35',
    });
    expect(reconstructBarbellTotal({ bar: d('15'), perSide: d('5'), collars: d('5') })).toEqual({
      ok: true,
      value: '30',
    });
    expect(reconstructBarbellTotal({ bar: d('20'), perSide: d('1.25'), collars: d('0') })).toEqual({
      ok: true,
      value: '22.5',
    });
    expect(reconstructBarbellTotal({ bar: d('20'), perSide: d('-5'), collars: d('0') })).toEqual({
      ok: false,
      error: { kind: 'invalid', field: 'perSide', code: 'not_a_mass' },
    });
  });
});

describe('G-073 applyLoadInterpretation: "total" or "plates per side" for imported barbell loads (BR-035)', () => {
  const d = (v: string) => v as Decimal;
  const text = [
    '01/12/2026;Ramat cu bara;5;kg;8',
    '02/12/2026;Ramat cu bara;2,5;lb;8',
    '03/12/2026;Ramat cu bara;x;kg;8',
  ].join('\n');
  const rows = interpretRows(table(text, 'semicolon'), DAY_FIRST, MAP);
  const perSide = { kind: 'perSide', bar: d('20'), collars: d('5') } as const;

  test('G-073 no choice and "total" keep every row exactly as recorded (D-346)', () => {
    expect(applyLoadInterpretation(rows, null)).toEqual(rows);
    expect(applyLoadInterpretation(rows, { kind: 'total' })).toEqual(rows);
  });

  test('G-073 "plates per side" replaces each load S by B + 2 × S + K in the row unit and re-fingerprints it', () => {
    const out = applyLoadInterpretation(rows, perSide);
    expect(out.map((r) => [r.load, r.unit])).toEqual([
      ['35', 'kg'], // 20 + 2 × 5 + 5 (TV-017)
      ['30', 'lb'], // 20 + 2 × 2.5 + 5, the row's own unit; no conversion
      [null, 'kg'], // an unread load is not invented
    ]);
    expect(out[0]?.fingerprint).not.toBe(rows[0]?.fingerprint);
    expect(out[0]?.fingerprint).toBe(fingerprintRow(out[0] as PreviewRow));
    expect(out[0]?.status).toBe('ready');
    expect(out[2]?.status).toBe('needs_confirmation');
    expect(out[2]?.problems).toContain('load');
  });

  test('G-073 a load that cannot be reconstructed becomes unread, never a guess (ADR-012)', () => {
    const bad = applyLoadInterpretation(rows.slice(0, 1), { kind: 'perSide', bar: d('-20'), collars: d('5') });
    expect(bad[0]?.load).toBeNull();
    expect(bad[0]?.status).toBe('needs_confirmation');
  });

  test('G-073 the sent batch holds the chosen interpretation, not the file value', () => {
    const links: ExerciseLinks = { 'Ramat cu bara': { kind: 'existing', exerciseId: ROW_ID } };
    const sent = (interpretation: Parameters<typeof applyLoadInterpretation>[1]) =>
      buildImportPayload({
        rows: buildImportPreview(applyLoadInterpretation(rows, interpretation), null, links),
        links,
        format: DAY_FIRST,
        mapping: MAP,
        fileFingerprint: 'a'.repeat(64),
        zone: 'Europe/Bucharest' as IanaZone,
        newId: () => ROW_ID,
      }).sessions.flatMap((x) => x.sets.map((y) => y.loadValue));
    expect(sent(perSide)).toEqual(['35', '30']);
    expect(sent({ kind: 'total' })).toEqual(['5', '2.5']);
  });
});

describe('G-073 a deep link to a later step needs a complete load reading', () => {
  test('G-073 "plates per side" without bar and collar masses is not ready for the exercises and preview steps', () => {
    resetWizard();
    updateWizard({
      file: { name: 'a.csv', text: '03/04/2026;Ramat cu bara;5;kg;8\n', fingerprint: 'f' },
      format: { delimiter: 'semicolon', dateOrder: 'dmy', decimalMark: 'comma' },
      mapping: {
        ...wizardState().mapping,
        date: 0,
        exercise: 1,
        load: 2,
        reps: 4,
        unitSource: 'column',
        unitColumn: 3,
      },
    });
    expect([stepReady(wizardState(), 3), stepReady(wizardState(), 4)]).toEqual([true, true]);
    updateWizard({ loadReading: { ...EMPTY_LOAD_DRAFT, kind: 'perSide' } });
    expect([stepReady(wizardState(), 3), stepReady(wizardState(), 4)]).toEqual([false, false]);
    updateWizard({ loadReading: { kind: 'perSide', bar: '20', collars: '5' } });
    expect([stepReady(wizardState(), 3), stepReady(wizardState(), 4)]).toEqual([true, true]);
    resetWizard();
  });
});

// T-119: a seeded generator (mulberry32) so a failure reproduces from its seed.
function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('T-119 property: arbitrary input never throws and every row gets exactly one status', () => {
  const ALPHABET = ['a', '1', '0', ',', ';', '\t', '"', '\n', '\r', '/', '.', '-', ' ', 'kg', 'lb', 'ă', '='];
  test.each([1, 2, 3, 4, 5])('T-119 seed %i: 300 random files', (seed) => {
    const next = random(seed);
    const pick = <T>(list: ReadonlyArray<T>): T => list[Math.floor(next() * list.length)] as T;
    for (let i = 0; i < 300; i += 1) {
      const raw =
        next() < 0.3
          ? Uint8Array.from({ length: Math.floor(next() * 64) }, () => Math.floor(next() * 256))
          : bytes(Array.from({ length: Math.floor(next() * 120) }, () => pick(ALPHABET)).join(''));
      for (const delimiter of ['comma', 'semicolon', 'tab'] as const) {
        const parsed = parseCsv(raw, delimiter);
        if (!parsed.ok) {
          expect(parsed.error.field).toBe('file');
          continue;
        }
        const col = () => Math.floor(next() * 6);
        const mapping: ColumnMapping = {
          date: col(),
          exercise: col(),
          load: col(),
          unit: next() < 0.5 ? { column: col() } : { fixed: 'kg' },
          reps: col(),
          ...(next() < 0.5 ? { setOrder: col() } : {}),
        };
        const rows = interpretRows(
          parsed.value,
          {
            dateOrder: pick(['dmy', 'mdy', 'ymd', null] as const),
            decimalMark: pick(['point', 'comma', null] as const),
          },
          mapping,
        );
        expect(rows).toHaveLength(parsed.value.rows.length);
        const labels = Object.fromEntries(rows.map((r) => [r.exerciseLabel, { kind: 'new' } as const]));
        const preview = buildImportPreview(rows, { importedFingerprints: [], loggedOn: [] }, labels);
        expect(preview).toHaveLength(rows.length);
        for (const row of preview) {
          expect(ROW_STATUSES).toContain(row.status);
          // A row is ready only when every value was read (BR-038..BR-040).
          if (row.status === 'ready') expect(row.problems).toEqual([]);
        }
      }
    }
  });
});
