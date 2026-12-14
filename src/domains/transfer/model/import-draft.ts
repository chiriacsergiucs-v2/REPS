// The import wizard's same-device draft (G-075, D-453; ADR-010, C-PL-03 reader and owner pattern). It holds journal
// data (the file's text, the client's choices, links and row fixes), so it lives only on this device: one record per
// account, removed when the import is sent, on "Anulează importul" and at sign-out. `parseImportDraft` is the owner's
// reader: a record it cannot read is reported by the platform as `unreadable` and kept, never deleted.
import type { AccountId } from '../../../shared/ids.ts';
import type { ExerciseLinks, FormatChoices, LoadUnit, RowFix } from './types.ts';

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

export type ImportDraft = {
  accountId: AccountId;
  file: { name: string; text: string; fingerprint: string };
  format: FormatChoices;
  mapping: MappingDraft;
  links: ExerciseLinks;
  fixes: Readonly<Record<number, RowFix>>;
};

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const oneOfOrNull = <T extends string>(v: unknown, allowed: readonly T[]): v is T | null =>
  v === null || (typeof v === 'string' && (allowed as readonly string[]).includes(v));
const indexOrNull = (v: unknown): v is number | null => v === null || (Number.isInteger(v) && (v as number) >= 0);

const MAPPING_INDEXES = ['date', 'exercise', 'load', 'reps', 'unitColumn', 'setOrder', 'session'] as const;

/** The owner's reader: the typed draft, or null when the record is not an import draft this version can read. */
export function parseImportDraft(raw: Record<string, unknown>): ImportDraft | null {
  const { accountId, file, format, mapping, links, fixes } = raw;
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
  return {
    accountId: accountId as AccountId,
    file: { name: file.name as string, text: file.text as string, fingerprint: file.fingerprint as string },
    format: format as FormatChoices,
    mapping: mapping as MappingDraft,
    links: links as ExerciseLinks,
    fixes: fixes as ImportDraft['fixes'],
  };
}
