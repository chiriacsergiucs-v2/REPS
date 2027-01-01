// SCR-050 Import 1/5 — file and format (F-023 steps 1-2; BR-038, D-333, SM-5 rows 1-3; screens.md). The file is read
// and decoded on this device (C-TR-01); delimiter, date order and decimal mark are three separate choices with none
// preselected; "Continuă" stays aria-disabled until all three are chosen (UIAC-SCR050-01). Cells are rendered as text
// only, never as markup or formulas (T-117). The raw table scrolls inside its own labelled region (UIAC-SCR050-03).
import { useMemo, useState, type ChangeEvent, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Checkbox, ChoiceGroup, Icon, LoadingState } from '../../../ui-kit/index.ts';
import {
  decodeCsvText,
  parseCsvText,
  rawLines,
  type DateOrder,
  type DecimalMark,
  type Delimiter,
} from '@reps/domain-transfer/model';
import { ResumePanel, SentImportNotice } from './DraftKeeper.tsx';
import { ImportHistorySection } from './ImportHistory.tsx';
import {
  columnName,
  FilePicker,
  readFileBytes,
  sha256Hex,
  WizardActions,
  WizardPage,
  type TransferContext,
} from './shared.tsx';
import { EMPTY_MAPPING, updateWizard, type ImportHistory } from '@reps/domain-transfer';
import { useHeldImport, useWizard } from './wizard-hooks.ts';
import './transfer.css';

const PREVIEW_ROWS = 10; // display only (screens.md SCR-050)

/** CMP-202 RawRowsTable: the cells as they are in the file, in a keyboard-scrollable region. */
export function RawRowsTable({
  rows,
  caption,
  header = null,
}: {
  rows: ReadonlyArray<ReadonlyArray<string>>;
  caption: string;
  /** Row 1 of the file when "Prima linie este antet" is chosen: its cells name the columns (G-074). */
  header?: ReadonlyArray<string> | null;
}) {
  const width = rows.reduce((max, row) => Math.max(max, row.length, header?.length ?? 0), 0);
  return (
    <div className="import__scroll" role="region" aria-label={caption} tabIndex={0}>
      <table className="import__table">
        <caption>{caption}</caption>
        <thead>
          <tr>
            {Array.from({ length: width }, (_, i) => (
              <th key={i} scope="col">
                {columnName(i, header)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, r) => (
            <tr key={r}>
              {Array.from({ length: width }, (_, i) => (
                <td key={i}>{row[i] ?? ''}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** `history`: the past imports with their undo; the app passes it, so without it the section is absent. */
export function FileScreen({ ctx, history }: { ctx: TransferContext; history?: ImportHistory }): ReactElement {
  const state = useWizard(ctx.accountId);
  useHeldImport(ctx, state);
  const [reading, setReading] = useState(false);
  const { file, format } = state;

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    if (!chosen) return;
    setReading(true);
    try {
      const bytes = await readFileBytes(chosen);
      const text = decodeCsvText(bytes);
      if (!text.ok) {
        updateWizard({ file: null, unreadable: true, fixes: {}, links: {}, mapping: EMPTY_MAPPING });
      } else {
        const fingerprint = await sha256Hex(bytes);
        updateWizard({
          file: { name: chosen.name, text: text.value, fingerprint },
          unreadable: false,
          fixes: {},
          links: {},
          mapping: EMPTY_MAPPING,
        });
      }
    } catch {
      // The browser could not read the file (removed, no permission): the same answer as a file that does not decode.
      updateWizard({ file: null, unreadable: true, fixes: {}, links: {}, mapping: EMPTY_MAPPING });
    } finally {
      setReading(false);
    }
  };

  // Parsed once per file and delimiter, not on every render (A4-15).
  const text = file?.text;
  const delimiter = format.delimiter;
  const table = useMemo(
    () => (text !== undefined && delimiter ? parseCsvText(text, delimiter) : null),
    [text, delimiter],
  );
  const unreadable = state.unreadable || (table !== null && !table.ok);
  const headerRow = format.headerRow === true;
  const header = headerRow && table?.ok ? (table.value.rows[0] ?? null) : null;
  const rows = file
    ? table?.ok
      ? table.value.rows.slice(headerRow ? 1 : 0, (headerRow ? 1 : 0) + PREVIEW_ROWS)
      : rawLines(file.text)
          .slice(0, PREVIEW_ROWS)
          .map((line) => [line])
    : [];
  const complete = file !== null && !unreadable && format.delimiter && format.dateOrder && format.decimalMark;

  return (
    <WizardPage step={1}>
      <ResumePanel ctx={ctx} />
      <SentImportNotice ctx={ctx} />
      <div className="card import__file">
        <FilePicker
          title={t('import.chooseFile')}
          hint={t('import.pickHint')}
          accept=".csv,text/csv"
          onChange={(event) => void choose(event)}
        />
        {file ? <p className="import__file-name">{file.name}</p> : null}
        <p className="import__note">
          <Icon name="lock" /> <span>{t('import.localNote')}</span>
        </p>
        <p className="import__note import__note--draft">
          <Icon name="file" /> <span>{t('import.draftNote')}</span>
        </p>
      </div>
      {reading ? <LoadingState rows={1} /> : null}
      {unreadable ? <p role="alert">{t('import.unreadable')}</p> : null}
      {file ? (
        <>
          <div className="card import__fields">
            <ChoiceGroup<Delimiter>
              appearance="chips"
              legend={t('import.delimiter')}
              value={format.delimiter}
              options={[
                { value: 'comma', label: t('import.delimiter.comma') },
                { value: 'semicolon', label: t('import.delimiter.semicolon') },
                { value: 'tab', label: t('import.delimiter.tab') },
              ]}
              onChange={(delimiter) => updateWizard((s) => ({ format: { ...s.format, delimiter }, fixes: {} }))}
            />
            <ChoiceGroup<DateOrder>
              appearance="chips"
              legend={t('import.dateOrder')}
              value={format.dateOrder}
              options={[
                { value: 'dmy', label: t('import.date.dmy') },
                { value: 'mdy', label: t('import.date.mdy') },
                { value: 'ymd', label: t('import.date.ymd') },
              ]}
              onChange={(dateOrder) => updateWizard((s) => ({ format: { ...s.format, dateOrder }, fixes: {} }))}
            />
            <ChoiceGroup<DecimalMark>
              appearance="chips"
              legend={t('import.decimal')}
              value={format.decimalMark}
              options={[
                { value: 'point', label: t('import.decimal.point') },
                { value: 'comma', label: t('import.decimal.comma') },
              ]}
              onChange={(decimalMark) => updateWizard((s) => ({ format: { ...s.format, decimalMark }, fixes: {} }))}
            />
            <Checkbox
              label={t('import.hasHeader')}
              checked={headerRow}
              onChange={(checked) => updateWizard((s) => ({ format: { ...s.format, headerRow: checked }, fixes: {} }))}
            />
          </div>
          {rows.length > 0 || header ? (
            <div className="card">
              <RawRowsTable rows={rows} caption={t('import.rawRows')} header={header} />
            </div>
          ) : null}
          <WizardActions
            ctx={ctx}
            state={state}
            back={null}
            onContinue={() => ctx.nav.go(ctx.nav.columns)}
            blockedReason={complete ? undefined : t('import.formatHint')}
          />
        </>
      ) : null}
      {history ? <ImportHistorySection ctx={ctx} history={history} /> : null}
    </WizardPage>
  );
}
