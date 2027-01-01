// Import 1/5, file and format (SCR-050, F-023 steps 1-2; BR-038, D-333, SM-5 rows 1-3; native). The CSV is picked as a
// file (expo-document-picker, Task 740, Question 760): its own bytes go through the same decode, SHA-256 fingerprint and
// interpretation as the web's chosen file, so the preview, the import and the fingerprint equal the web's for the same
// file (Question 761). Pasting the text stays as a separate path; its bytes are the text's UTF-8 encoding. The file is
// read and decoded on this device (C-TR-01); delimiter, date order and decimal mark are three separate choices with none
// preselected; "Continuă" stays disabled until all three are chosen. Cells are shown as text only, never as markup or
// formulas (T-117).
import {
  parseCsvText,
  rawLines,
  type DateOrder,
  type DecimalMark,
  type Delimiter,
  updateWizard,
} from '@reps/domain-transfer';
import { t } from '@reps/i18n';
import { AppText, Button, ChoiceGroup, StatusBanner, Checkbox, Card, HeroImage } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { NoteField } from '../ui.tsx';
import { ResumePanel, SentImportNotice, WizardDraftKeeper } from './draft.tsx';
import { pickCsvFile } from '../../platform/files.ts';
import { applyCsvBytes, markUnreadable } from './csv-file.ts';
import { utf8Bytes } from './hash.ts';
import { RawRowsTable, useTransferContext, WizardActions, WizardPage, type TransferContext } from './shared.tsx';
import { useWizard } from './wizard-hooks.ts';

const PREVIEW_ROWS = 10; // display only

export function FileScreen() {
  const host = useTransferContext();
  if ('redirect' in host) return host.redirect;
  return <FileStep ctx={host.ctx} />;
}

function FileStep({ ctx }: { ctx: TransferContext }) {
  const state = useWizard(ctx.accountId);
  const router = useRouter();
  const [pasted, setPasted] = useState('');
  const [reading, setReading] = useState(false);
  const { file, format } = state;

  const choose = async () => {
    setReading(true);
    const picked = await pickCsvFile();
    if (picked === 'unreadable') markUnreadable();
    else if (picked) applyCsvBytes(picked.name, picked.bytes);
    setReading(false);
  };

  const applyText = () => {
    applyCsvBytes(t('import.paste.name'), utf8Bytes(pasted));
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
    <WizardPage step={1} back={() => (router.canGoBack() ? router.back() : router.replace('/account'))}>
      <WizardDraftKeeper ctx={ctx} />
      <ResumePanel ctx={ctx} />
      <SentImportNotice ctx={ctx} />
      <HeroImage art="import-csv" variant="banner" />
      <Button
        variant={file ? 'secondary' : 'primary'}
        label={t('import.chooseFile')}
        onPress={() => void choose()}
        disabled={reading}
      />
      <NoteField
        label={t('import.paste.label')}
        hint={t('import.paste.hint')}
        value={pasted}
        onChangeText={setPasted}
        minLines={6}
      />
      <Button label={t('import.paste.use')} variant="secondary" onPress={applyText} disabled={pasted.trim() === ''} />
      <AppText variant="caption" color="muted">
        {t('import.localNote')}
      </AppText>
      <AppText variant="caption" color="muted">
        {t('import.draftNote')}
      </AppText>
      {unreadable ? <StatusBanner tone="error" message={t('import.unreadable')} /> : null}
      {file ? (
        <>
          <Card>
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
            <Checkbox
              label={t('import.hasHeader')}
              checked={headerRow}
              onChange={(checked) => updateWizard((s) => ({ format: { ...s.format, headerRow: checked }, fixes: {} }))}
            />
          </Card>
          {rows.length > 0 || header ? (
            <RawRowsTable rows={rows} caption={t('import.rawRows')} header={header} />
          ) : null}
          <WizardActions
            ctx={ctx}
            state={state}
            onContinue={() => ctx.nav.go(ctx.nav.columns)}
            blockedReason={complete ? undefined : t('import.formatHint')}
          />
        </>
      ) : null}
    </WizardPage>
  );
}
