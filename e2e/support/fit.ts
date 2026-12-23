// A minimal FIT activity file (one running session made by manufacturer 1), built byte by byte so no binary fixture is
// kept in the repository; the same layout as tests/transfer/fit-parser-u2.test.ts.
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

export function fitFile(): Buffer {
  // FIT time counts seconds from 1989-12-31T00:00:00Z.
  const start = Date.parse('2026-03-01T10:00:00.000Z') / 1000 - 631_065_600;
  const data = [
    ...message(0, 0, [[1, 2, UINT16, 1]]),
    ...message(1, 18, [
      [2, 4, UINT32, start],
      [5, 1, UINT8, 1],
      [8, 4, UINT32, 1_800_600],
      [9, 4, UINT32, 500_025],
      [11, 2, UINT16, 320],
    ]),
  ];
  const body = [12, 0x10, ...le(2132, 2), ...le(data.length, 4), ...[...'.FIT'].map((c) => c.charCodeAt(0)), ...data];
  return Buffer.from([...body, ...le(crc16(body), 2)]);
}
