// transfer export model (WP-061, C-TR-08; S1 unit): the provisional CSV (OPEN-312 comma variant, G-037). Moved from
// tests/domains/strength/strength-model.test.ts with the model (G-038); the vector and assertions are unchanged.
import { describe, expect, test } from 'vitest';
import {
  EXPORT_COLUMNS,
  EXPORT_FORMAT,
  formatExportCsv,
  type ExportHeaders,
} from '../../src/domains/transfer/index.ts';
import type { Decimal } from '../../src/shared/decimal.ts';
import type { Uuid } from '../../src/shared/ids.ts';
import type { CivilDate } from '../../src/shared/time.ts';

const D = (v: string) => v as Decimal;
const ROW = 'bbbbbbbb-0000-4000-8000-000000000001' as Uuid;

describe('export CSV (C-TR-08, PROVISIONAL: OPEN-312 comma variant)', () => {
  const headers = Object.fromEntries(EXPORT_COLUMNS.map((c) => [c, c])) as ExportHeaders;

  test('T-156 one row per set with the BR-037 columns, RFC 4180 quoting, CRLF, ISO dates, decimal point', () => {
    expect(EXPORT_FORMAT).toEqual({ status: 'provisional', decision: 'OPEN-312', variant: 'comma' });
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
});
