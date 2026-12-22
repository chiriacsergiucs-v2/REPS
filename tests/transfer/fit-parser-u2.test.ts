// Task 275 (D-729 catch-up): decodeFitFile and fitActivitiesFrom on FIT files built byte by byte here: valid, truncated,
// bad CRC, no session, not FIT, too large, and the negative values the typed model refuses.
import { describe, expect, test } from 'vitest';
import { decodeFitFile, FIT_MAX_BYTES } from '../../apps/web/src/platform/fit-file/index.ts';
import { fitActivitiesFrom } from '../../packages/domain-transfer/src/model/fit.ts';

const CRC_TABLE = [
  0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01,
  0x8801, 0x4400,
];
const crc16 = (bytes: number[]) =>
  bytes.reduce((crc, byte) => {
    for (const nibble of [byte & 0xf, byte >> 4])
      crc = (crc >> 4) ^ (CRC_TABLE[crc & 0xf] ?? 0) ^ (CRC_TABLE[nibble] ?? 0);
    return crc;
  }, 0);
const le = (value: number, size: number) => Array.from({ length: size }, (_, i) => (value >>> (8 * i)) & 0xff);

// [field number, size, base type, raw value]
type Field = [number, number, number, number];
const UINT8 = 0x00;
const UINT16 = 0x84;
const UINT32 = 0x86;

const message = (local: number, global: number, fields: Field[]) => [
  0x40 | local,
  0,
  0,
  ...le(global, 2),
  fields.length,
  ...fields.flatMap(([num, size, type]) => [num, size, type]),
  local,
  ...fields.flatMap(([, size, , value]) => le(value, size)),
];

function fitFile(...records: number[][]): Uint8Array {
  const data = records.flat();
  const body = [12, 0x10, ...le(2132, 2), ...le(data.length, 4), ...[...'.FIT'].map((c) => c.charCodeAt(0)), ...data];
  return Uint8Array.from([...body, ...le(crc16(body), 2)]);
}

const START = '2026-03-01T10:00:00.000Z';
const fitTime = Date.parse(START) / 1000 - 631_065_600;
const fileId = message(0, 0, [[1, 2, UINT16, 1]]); // manufacturer 1: garmin
const session = message(1, 18, [
  [2, 4, UINT32, fitTime],
  [5, 1, UINT8, 1], // sport: running
  [8, 4, UINT32, 1_800_600], // total_timer_time, ms
  [9, 4, UINT32, 500_025], // total_distance, cm
  [11, 2, UINT16, 320],
]);
const valid = fitFile(fileId, session);
const unreadable = { ok: false, error: { kind: 'fit_unreadable' } };

async function activities(bytes: Uint8Array) {
  const decoded = await decodeFitFile(bytes);
  if (!decoded.ok) throw new Error(decoded.error.kind);
  return fitActivitiesFrom(decoded.value);
}

describe('Task 275 FIT parser', () => {
  test('a valid file gives one typed record', async () => {
    expect(await activities(valid)).toEqual({
      ok: true,
      value: [
        {
          source: 'garmin',
          sourceRef: `garmin:${START}:running`,
          startedAt: START,
          sport: 'running',
          durationSeconds: 1801,
          distanceM: '5000.25',
          energyKcal: '320',
        },
      ],
    });
  });

  test('a view into a larger buffer is decoded from its own offset', async () => {
    const padded = new Uint8Array(valid.length + 6);
    padded.set(valid, 3);
    expect(await decodeFitFile(padded.subarray(3, 3 + valid.length))).toMatchObject({ ok: true });
  });

  test.each([
    ['empty input', new Uint8Array()],
    ['a text file', new TextEncoder().encode('date,distance\n2026-03-01,5\n')],
    ['a file cut inside the records', valid.slice(0, valid.length - 10)],
    ['a file without its CRC', valid.slice(0, valid.length - 2)],
    ['a file with trailing bytes', Uint8Array.from([...valid, 0, 0])],
  ])('%s is unreadable', async (_name, bytes) => {
    expect(await decodeFitFile(bytes)).toEqual(unreadable);
  });

  test('one changed data byte fails the CRC', async () => {
    const damaged = Uint8Array.from(valid);
    const at = damaged.length - 3;
    damaged[at] = (damaged[at] ?? 0) ^ 0x01;
    expect(await decodeFitFile(damaged)).toEqual(unreadable);
  });

  test('a file over the size limit is refused', async () => {
    expect(await decodeFitFile(new Uint8Array(FIT_MAX_BYTES + 1))).toEqual(unreadable);
  });

  test('a valid file with no session has no activity', async () => {
    expect(await activities(fitFile(fileId))).toEqual({ ok: false, error: { kind: 'fit_no_activity' } });
  });

  test('readings absent from the file are null and the source falls back', async () => {
    const bare = message(1, 18, [[2, 4, UINT32, fitTime]]);
    expect(await activities(fitFile(bare))).toEqual({
      ok: true,
      value: [
        {
          source: 'fit',
          sourceRef: `fit:${START}:unknown`,
          startedAt: START,
          sport: null,
          durationSeconds: null,
          distanceM: null,
          energyKcal: null,
        },
      ],
    });
  });

  test('a session without a start time is refused', async () => {
    expect(await activities(fitFile(message(1, 18, [[9, 4, UINT32, 100]])))).toEqual({
      ok: false,
      error: { kind: 'fit_invalid_value', field: 'startedAt' },
    });
  });

  // FIT stores these readings unsigned, so a negative one reaches the model only as a decoded structure.
  test.each([
    ['total_timer_time', 'durationSeconds'],
    ['total_distance', 'distanceM'],
    ['total_calories', 'energyKcal'],
  ])('a negative or non-finite %s refuses the whole file', (key, field) => {
    for (const value of [-1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const good = { start_time: new Date(START) };
      const decoded = { sessions: [good, { ...good, [key]: value }] };
      expect(fitActivitiesFrom(decoded as never)).toEqual({
        ok: false,
        error: { kind: 'fit_invalid_value', field },
      });
    }
  });
});
