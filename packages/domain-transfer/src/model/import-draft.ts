// The import wizard's same-device draft (G-075, D-453; ADR-010, C-PL-03 reader and owner pattern). It holds journal
// data (the file's text, the client's choices, links and row fixes), so it lives only on this device: one record per
// account, removed when the import is sent, on "Anulează importul", at sign-out and, at launch, when its account is no
// longer signed in (D-472). `parseImportDraft` is the owner's
// reader: a record it cannot read is reported by the platform as `unreadable` and kept, never deleted.
import type { AccountId } from '@reps/shared/ids';
import type { ExerciseLinks, FormatChoices, ImportSummary, LoadUnit, RowFix } from './types.ts';

export type MappingDraft = {
  date: number | null;
  exercise: number | null;
  load: number | null;
  reps: number | null;
  unitSource: 'column' | 'fixed' | null;
  unitColumn: number | null;
  unitFixed: LoadUnit | null;
  setOrder: number | null;
  session: number | null;
};

/** SCR-051's load reading as typed (G-073): null until chosen, never preselected (BR-038); masses are the typed text. */
export type LoadReadingDraft = { kind: 'total' | 'perSide' | null; bar: string; collars: string };

export type ImportDraft = {
  accountId: AccountId;
  file: { name: string; text: string; fingerprint: string };
  format: FormatChoices;
  mapping: MappingDraft;
  links: ExerciseLinks;
  fixes: Readonly<Record<number, RowFix>>;
  /** G-136: kept with the draft; absent in a draft written before this field existed. */
  loadReading?: LoadReadingDraft;
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOfOrNull = <T extends string>(v: unknown, allowed: readonly T[]): v is T | null =>
  v === null || (typeof v === 'string' && (allowed as readonly string[]).includes(v));
const indexOrNull = (v: unknown): v is number | null => v === null || (Number.isInteger(v) && (v as number) >= 0);

const MAPPING_INDEXES = ['date', 'exercise', 'load', 'reps', 'unitColumn', 'setOrder', 'session'] as const;

/** The owner's reader: the typed draft, or null when the record is not an import draft this version can read. */
export function parseImportDraft(raw: Record<string, unknown>): ImportDraft | null {
  const { accountId, file, format, mapping, links, fixes, loadReading } = raw;
  if (typeof accountId !== 'string') return null;
  if (!isRecord(file) || ![file.name, file.text, file.fingerprint].every((v) => typeof v === 'string')) return null;
  if (
    !isRecord(format) ||
    !oneOfOrNull(format.delimiter, ['comma', 'semicolon', 'tab'] as const) ||
    !oneOfOrNull(format.dateOrder, ['dmy', 'mdy', 'ymd'] as const) ||
    !oneOfOrNull(format.decimalMark, ['point', 'comma'] as const) ||
    (format.headerRow !== undefined && typeof format.headerRow !== 'boolean')
  )
    return null;
  if (
    !isRecord(mapping) ||
    !MAPPING_INDEXES.every((k) => indexOrNull(mapping[k])) ||
    !oneOfOrNull(mapping.unitSource, ['column', 'fixed'] as const) ||
    !oneOfOrNull(mapping.unitFixed, ['kg', 'lb'] as const)
  )
    return null;
  if (!isRecord(links) || !Object.values(links).every((l) => isRecord(l) && typeof l.kind === 'string')) return null;
  if (!isRecord(fixes) || !Object.values(fixes).every(isRecord)) return null;
  if (
    loadReading !== undefined &&
    (!isRecord(loadReading) ||
      !oneOfOrNull(loadReading.kind, ['total', 'perSide'] as const) ||
      typeof loadReading.bar !== 'string' ||
      typeof loadReading.collars !== 'string')
  )
    return null;
  return {
    accountId: accountId as AccountId,
    file: { name: file.name as string, text: file.text as string, fingerprint: file.fingerprint as string },
    format: format as FormatChoices,
    mapping: mapping as MappingDraft,
    links: links as ExerciseLinks,
    fixes: fixes as ImportDraft['fixes'],
    ...(loadReading === undefined ? {} : { loadReading: loadReading as LoadReadingDraft }),
  };
}

/** The answered result of an import resent at launch, kept on the device until the owner has seen it (G-133, D-472). */
export type ImportRefusal = 'rejected' | 'consent';
export type SentImport = { accountId: AccountId } & ({ summary: ImportSummary } | { refused: ImportRefusal });

const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0;
const isStrings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** The owner's reader for the kept result: the typed record, or null when this version cannot read it. */
export function parseSentImport(raw: Record<string, unknown>): SentImport | null {
  const { accountId, summary, refused } = raw;
  if (typeof accountId !== 'string') return null;
  if (refused === 'rejected' || refused === 'consent') return { accountId: accountId as AccountId, refused };
  if (!isRecord(summary)) return null;
  if (
    typeof summary.batchId !== 'string' ||
    ![
      summary.rowCount,
      summary.importedCount,
      summary.duplicateCount,
      summary.possibleDuplicateSkippedCount,
      summary.unresolvedCount,
      summary.needsConfirmationCount,
    ].every(isCount) ||
    !isStrings(summary.sessionIds) ||
    !isStrings(summary.unresolvedLabels)
  )
    return null;
  return { accountId: accountId as AccountId, summary: summary as unknown as ImportSummary };
}
