// transfer export model (WP-061, C-TR-08; S1 unit): the CSV (OPEN-312 comma variant; formula cells, G-037). Moved from
// tests/domains/strength/strength-model.test.ts with the model (G-038); the vector and assertions are unchanged.
import { describe, expect, test } from 'vitest';
import {
  EXPORT_COLUMNS,
  EXPORT_FORMAT,
  formatExportCsv,
  type ExportHeaders,
} from '../../apps/web/src/domains/transfer/index.ts';
import type { Decimal } from '../../apps/web/src/shared/decimal.ts';
import type { Uuid } from '../../apps/web/src/shared/ids.ts';
import type { CivilDate } from '../../apps/web/src/shared/time.ts';

const D = (v: string) => v as Decimal;
const ROW = 'bbbbbbbb-0000-4000-8000-000000000001' as Uuid;

describe('export CSV (C-TR-08, comma variant decided, D-476)', () => {
  const headers = Object.fromEntries(EXPORT_COLUMNS.map((c) => [c, c])) as ExportHeaders;

  test('T-156 one row per set with the BR-037 columns, RFC 4180 quoting, CRLF, ISO dates, decimal point', () => {
    expect(EXPORT_FORMAT).toEqual({ status: 'decided', decision: 'D-476', variant: 'comma' });
    const file = formatExportCsv(
      [
        {
          sessionId: ROW,
          workoutDate: '2026-12-07' as CivilDate,
          exercise: 'Ramat, "bară"',
          setOrder: 1,
          load: D('37.5'),
          unit: 'kg',
          reps: 8,
        },
        {
          sessionId: ROW,
          workoutDate: '2026-12-07' as CivilDate,
          exercise: 'Ramat, "bară"',
          setOrder: 2,
          load: D('100'),
          unit: 'lb',
          reps: 5,
        },
      ],
      headers,
      '2026-12-09' as CivilDate,
    );
    expect(file.fileName).toBe('ritm-antrenamente-2026-12-09.csv');
    expect(file.text).toBe(
      'sessionId,workoutDate,exercise,setOrder,load,unit,reps\r\n' +
        `${ROW},2026-12-07,"Ramat, ""bară""",1,37.5,kg,8\r\n` +
        `${ROW},2026-12-07,"Ramat, ""bară""",2,100,lb,5\r\n`,
    );
  });

  test('T-160 G-037 a text cell starting with = + - or @ gets a leading apostrophe; numbers, dates and units are untouched', () => {
    const row = (exercise: string, load: string) => ({
      sessionId: ROW,
      workoutDate: '2026-12-07' as CivilDate,
      exercise,
      setOrder: 1,
      load: D(load),
      unit: 'kg' as const,
      reps: 8,
    });
    const file = formatExportCsv(
      [
        row('=SUM(A1)', '-5'),
        row('+1', '1'),
        row('-x', '1'),
        row('@cmd', '1'),
        row('-"a",b', '1'),
        row("'=ok", '1'),
        row('a=b', '1'),
      ],
      headers,
      '2026-12-09' as CivilDate,
    );
    const lines = file.text.split('\r\n');
    expect(lines[1]).toBe(`${ROW},2026-12-07,'=SUM(A1),1,-5,kg,8`);
    expect(lines[2]).toBe(`${ROW},2026-12-07,'+1,1,1,kg,8`);
    expect(lines[3]).toBe(`${ROW},2026-12-07,'-x,1,1,kg,8`);
    expect(lines[4]).toBe(`${ROW},2026-12-07,'@cmd,1,1,kg,8`);
    expect(lines[5]).toBe(`${ROW},2026-12-07,"'-""a"",b",1,1,kg,8`);
    expect(lines[6]).toBe(`${ROW},2026-12-07,'=ok,1,1,kg,8`);
    expect(lines[7]).toBe(`${ROW},2026-12-07,a=b,1,1,kg,8`);
  });
});
