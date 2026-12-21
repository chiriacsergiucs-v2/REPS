// transfer types (contracts.md §2.7; F-023). Decimals are canonical strings (D-408); dates are civil dates (D-307).
// Additive to §2.7 (WP-060 report, G-070): `RawTable.lines`, the `PreviewRow` fields `setOrder`, `sessionLabel`,
// `problems` and `duplicateConfirmed`, `FormatChoices`, `ExerciseLink`, `RowFix` and `ImportSummary.unresolvedLabels`; G-074: `FormatChoices.headerRow`.
// Additive, G-073 (owner decision 2026-12-14): `LoadInterpretation`.
import type { CommonCommandError, Denied, Invalid } from '@reps/shared/errors';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import type { CivilDate, Instant } from '@reps/shared/time';

export type LoadUnit = 'kg' | 'lb';
export type Delimiter = 'comma' | 'semicolon' | 'tab';
export type DateOrder = 'dmy' | 'mdy' | 'ymd';
export type DecimalMark = 'point' | 'comma';
export type CsvFormat = { delimiter: Delimiter; dateOrder: DateOrder; decimalMark: DecimalMark };
/** The three choices as the client makes them on SCR-050: null until confirmed, never preselected (BR-038). */
export type FormatChoices = {
  delimiter: Delimiter | null;
  dateOrder: DateOrder | null;
  decimalMark: DecimalMark | null;
  /** "Prima linie este antet" (G-074, BR-038): never preselected; when true, record 1 is not interpreted as data. */
  headerRow?: boolean;
};
/** Column indexes are 0-based. */
export type ColumnMapping = {
  date: number;
  exercise: number;
  load: number;
  unit: { column: number } | { fixed: LoadUnit };
  reps: number;
  setOrder?: number;
  session?: number;
};
/** The records of the file and the 1-based line each starts on (the source row reference). */
export type RawTable = { rows: string[][]; lines: number[] };
export type RowStatus = 'ready' | 'needs_confirmation' | 'duplicate' | 'possible_duplicate' | 'unresolved_exercise';
export const ROW_STATUSES: ReadonlyArray<RowStatus> = [
  'ready',
  'needs_confirmation',
  'duplicate',
  'possible_duplicate',
  'unresolved_exercise',
];
/** What could not be read unambiguously (BR-038, BR-039, D-352). */
export type RowProblem = 'date' | 'load' | 'unit' | 'reps' | 'exercise' | 'setOrder';
export type PreviewRow = {
  rowNumber: number;
  cells: string[];
  date: CivilDate | null;
  load: Decimal | null;
  unit: LoadUnit | null;
  reps: number | null;
  /** The source set order: the mapped column, else the row's place among rows of its date, session and label. */
  setOrder: number | null;
  sessionLabel: string;
  exerciseLabel: string;
  /** An own exercise id, a new-exercise temp id (`new:<n>`), or null while unlinked. */
  exerciseRef: Uuid | string | null;
  fingerprint: string;
  status: RowStatus;
  problems: RowProblem[];
  /** The client confirmed the row's values in the row dialog (SM-5 row 7). */
  confirmedByClient: boolean;
  /** The client chose "Importă oricum" for a possible duplicate (AC-F023-08). */
  duplicateConfirmed: boolean;
};
/** How the client linked one label of the file (BR-040); a label with no entry is unlinked. */
export type ExerciseLink = { kind: 'existing'; exerciseId: Uuid } | { kind: 'new' } | { kind: 'unlinked' };
export type ExerciseLinks = Readonly<Record<string, ExerciseLink>>;
/** The client's correction of one row (CMP-207). */
export type RowFix = {
  date?: CivilDate;
  unit?: LoadUnit;
  load?: Decimal;
  reps?: number;
  /** Possible duplicate: true = "Importă oricum". */
  importAnyway?: boolean;
};
export type ImportCandidates = {
  importedFingerprints: string[];
  loggedOn: { date: CivilDate; exerciseId: Uuid }[];
};
export type ImportSummary = {
  batchId: Uuid;
  rowCount: number;
  importedCount: number;
  duplicateCount: number;
  possibleDuplicateSkippedCount: number;
  unresolvedCount: number;
  needsConfirmationCount: number;
  sessionIds: Uuid[];
  unresolvedLabels: string[];
};
/** One CSV row (C-TR-07, BR-037): the original load string and unit. */
export type ExportRow = {
  sessionId: Uuid;
  workoutDate: CivilDate;
  exercise: string;
  setOrder: number;
  load: Decimal;
  unit: LoadUnit;
  reps: number;
};
export type TransferError = Invalid<'file' | 'format' | 'mapping' | 'rows'> | Denied | CommonCommandError;
/** BR-035 inputs in one unit: bar mass B, plates per side S, and K, the mass of both collars together. */
export type BarbellConvention = { bar: Decimal; perSide: Decimal; collars: Decimal };
/**
 * How the client says the load column is written (SCR-051, BR-035, G-073): `total` keeps each load as recorded; `perSide`
 * reads it as plates per side S and imports B + 2 × S + K, with the bar mass B and the mass K of both collars together
 * typed by the client (no default, BR-038), in the unit of each row. No interpretation chosen = loads as recorded (D-346).
 */
export type LoadInterpretation = { kind: 'total' } | { kind: 'perSide'; bar: Decimal; collars: Decimal };

// Task 275-277 (F-126; additive to §2.7, C-TR-13): the activity records read from a FIT file, the import command's
// answer and the source preference.
/** The part of a decoded FIT file the model reads (what the platform decoder returns; lengths in metres, energy in kcal). */
export type FitDecoded = {
  file_ids?: ReadonlyArray<{ manufacturer?: unknown }>;
  sessions?: ReadonlyArray<{
    start_time?: unknown;
    sport?: unknown;
    total_timer_time?: unknown;
    total_elapsed_time?: unknown;
    total_distance?: unknown;
    total_calories?: unknown;
  }>;
};
/** One activity read from a file: the shape of one C-TR-13 item plus the sport name, which the command does not take. */
export type FitActivity = {
  source: string;
  sourceRef: string;
  startedAt: Instant;
  sport: string | null;
  durationSeconds: number | null;
  distanceM: Decimal | null;
  energyKcal: Decimal | null;
};
/** Why a FIT file gave no records (QG-15): never partial data, never a clamped value. */
export type FitError =
  | { kind: 'fit_unreadable' }
  | { kind: 'fit_no_activity' }
  | { kind: 'fit_invalid_value'; field: 'startedAt' | 'durationSeconds' | 'distanceM' | 'energyKcal' };
/** An activity as stored (C-TR-13 table, read back): the command's item plus its id. */
export type StoredActivity = Omit<FitActivity, 'sport'> & { id: Uuid };
export type ActivityImportSummary = { batchId: Uuid; importedCount: number; duplicateCount: number };
export type ActivityImportError =
  | Invalid<'activities' | 'source' | 'sourceRef' | 'startedAt' | 'durationSeconds' | 'distanceM' | 'energyKcal'>
  | CommonCommandError;
/** One preferred source per activity kind (`transfer_activity_source_preferences`). */
export type ActivitySourcePreference = { activityKind: string; preferredSource: string };
export type ActivityPreferenceError = Invalid<'activityKind' | 'preferredSource'> | CommonCommandError;
