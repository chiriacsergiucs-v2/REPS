// Import 1/5, file and format (SCR-050, F-023 steps 1-2; BR-038, D-333, SM-5 rows 1-3; native). A file picker needs an Expo
// package that is not pinned in apps/mobile (expo-document-picker; a follow-up task), so for now the CSV is pasted as text:
// the same bytes go through the same decode, fingerprint and interpretation as a chosen file, so the preview and the
// import equal the web's for the same content. The text is read and decoded on this device (C-TR-01); delimiter, date
// order and decimal mark are three separate choices with none preselected; "Continuă" stays disabled until all three are
// chosen. Cells are shown as text only, never as markup or formulas (T-117).
import {
  decodeCsvText,
  parseCsvText,
  rawLines,
  type DateOrder,
  type DecimalMark,
  type Delimiter,
} from '@reps/domain-transfer';
import { t } from '@reps/i18n';
import { AppText, Button, StatusBanner } from '@reps/ui-native';
import { useState } from 'react';
import { ChoiceGroup, NoteField, Toggle } from '../ui.tsx';
import { ResumePanel, SentImportNotice, WizardDraftKeeper } from './draft.tsx';
import { sha256Hex, utf8Bytes } from './hash.ts';
import { RawRowsTable, useTransferContext, WizardActions, WizardPage, type TransferContext } from './shared.tsx';
import { EMPTY_MAPPING, updateWizard } from '@reps/domain-transfer';
import { useWizard } from './wizard-hooks.ts';

const PREVIEW_ROWS = 10; // display only

export function FileScreen() {
  const host = useTransferContext();
  if ('redirect' in host) return host.redirect;
  return <FileStep ctx={host.ctx} />;
}

function FileStep({ ctx }: { ctx: TransferContext }) {
  const state = useWizard(ctx.accountId);
  const [pasted, setPasted] = useState('');
  const { file, format } = state;

  const applyText = () => {
    const bytes = utf8Bytes(pasted);
    const text = decodeCsvText(bytes);
    if (!text.ok) {
      updateWizard({ file: null, unreadable: true, fixes: {}, links: {}, mapping: EMPTY_MAPPING });
      return;
    }
    updateWizard({
      file: { name: t('import.paste.name'), text: text.value, fingerprint: sha256Hex(bytes) },
      unreadable: false,
      fixes: {},
      links: {},
      mapping: EMPTY_MAPPING,
    });
  };

  const table = file && format.delimiter ? parseCsvText(file.text, format.delimiter) : null;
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
      <WizardDraftKeeper ctx={ctx} />
      <ResumePanel ctx={ctx} />
      <SentImportNotice ctx={ctx} />
      <NoteField
        label={t('import.paste.label')}
        hint={t('import.paste.hint')}
        value={pasted}
        onChangeText={setPasted}
        minLines={6}
      />
      <Button label={t('import.paste.use')} onPress={applyText} disabled={pasted.trim() === ''} />
      <AppText variant="caption" color="muted">
        {t('import.localNote')}
      </AppText>
      <AppText variant="caption" color="muted">
        {t('import.draftNote')}
      </AppText>
      {unreadable ? <StatusBanner tone="error" message={t('import.unreadable')} /> : null}
      {file ? (
        <>
          <AppText>{file.name}</AppText>
          <ChoiceGroup<Delimiter>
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
            legend={t('import.decimal')}
            value={format.decimalMark}
            options={[
              { value: 'point', label: t('import.decimal.point') },
              { value: 'comma', label: t('import.decimal.comma') },
            ]}
            onChange={(decimalMark) => updateWizard((s) => ({ format: { ...s.format, decimalMark }, fixes: {} }))}
          />
          <Toggle
            label={t('import.hasHeader')}
            checked={headerRow}
            onChange={(checked) => updateWizard((s) => ({ format: { ...s.format, headerRow: checked }, fixes: {} }))}
          />
          {rows.length > 0 || header ? (
            <RawRowsTable rows={rows} caption={t('import.rawRows')} header={header} />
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
    </WizardPage>
  );
}
