// "Importuri anterioare" on import step 1: the account's past imports, each with its undo (native counterpart of the
// web's ImportHistory and UndoImport). The database decides what is removed (C-TR-12). Read online only.
import {
  importHistory,
  type PastImport,
  type UndoPreview,
  type UndoResult,
  type UndoSession,
} from '@reps/domain-transfer';
import { formatCivilDate, t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { civilDateAt } from '@reps/shared/time';
import { AppText, Button, Card, Loading, StatusBanner, useTheme } from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { IconBadge, pluralText, type TransferContext } from './shared.tsx';

const SHOWN = 10;

const dated = (date: CivilDate, sets: number): string =>
  t('import.undo.session', {
    date: formatCivilDate(date, 'short'),
    sets: pluralText(t('import.undo.sets', { count: String(sets) }), sets),
  });

export function ImportHistorySection({ ctx }: { ctx: TransferContext }) {
  const [imports, setImports] = useState<PastImport[] | 'loading' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(SHOWN);
  useEffect(() => {
    if (!ctx.online) return;
    let live = true;
    void importHistory.listImports().then((read) => live && setImports(read.ok ? read.value : 'failed'));
    return () => {
      live = false;
    };
  }, [ctx.online, attempt]);
  if (Array.isArray(imports) && imports.length === 0) return null;
  if (!ctx.online && !Array.isArray(imports)) return null;

  return (
    <Card title={t('import.past.title')}>
      {imports === 'loading' ? <Loading label={t('state.loading')} /> : null}
      {imports === 'failed' ? (
        <>
          <StatusBanner tone="error" message={t('error.generic')} />
          <Button
            variant="secondary"
            label={t('action.retry')}
            onPress={() => {
              setImports('loading');
              setAttempt((n) => n + 1);
            }}
          />
        </>
      ) : null}
      {Array.isArray(imports) ? (
        <>
          {imports.slice(0, limit).map((past) => (
            <PastImportRow key={past.batchId} ctx={ctx} past={past} />
          ))}
          {imports.length > limit ? (
            <Button
              variant="secondary"
              label={t('import.showMore', { shown: String(limit), total: String(imports.length) })}
              onPress={() => setLimit((n) => n + SHOWN)}
            />
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

const FAILED_TEXT = {
  preview: 'import.undo.previewFailed',
  undo: 'import.undo.failed',
  denied: 'import.undo.denied',
  consent: 'consent.required',
  offline: 'import.needsOnline',
} as const;

function PastImportRow({ ctx, past }: { ctx: TransferContext; past: PastImport }) {
  const theme = useTheme();
  const [preview, setPreview] = useState<UndoPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<keyof typeof FAILED_TEXT | null>(null);
  const [result, setResult] = useState<UndoResult | null>(null);
  const label = dated(civilDateAt(past.confirmedAt, ctx.zone), past.setCount);

  const open = async () => {
    setBusy(true);
    setFailed(null);
    const read = await importHistory.previewUndo(past.sessionIds);
    if (read.ok) setPreview(read.value);
    else setFailed('preview');
    setBusy(false);
  };

  const confirm = async () => {
    setBusy(true);
    setFailed(null);
    const key = pendingKey(ctx.accountId, 'transfer_undo_import', past.batchId);
    const answer = await runWithPending(key, { batchId: past.batchId }, (operationId) =>
      importHistory.undoImport(past.batchId, { operationId, accountId: ctx.accountId }),
    );
    setBusy(false);
    if (answer.ok) return setResult(answer.value);
    const kind = answer.error.kind;
    setFailed(
      kind === 'denied' ? 'denied' : kind === 'consent_required' ? 'consent' : kind === 'offline' ? 'offline' : 'undo',
    );
  };

  const sessions = (heading: string, list: UndoSession[]) =>
    list.length === 0 ? null : (
      <View style={{ gap: theme.spacing.space1 }}>
        <AppText accessibilityRole="header" weight="600">
          {heading}
        </AppText>
        {list.map((s) => (
          <AppText key={s.sessionId}>{dated(s.sessionDate, s.setCount)}</AppText>
        ))}
      </View>
    );

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing.space2 }}>
        <IconBadge name="history" tone="fresh" />
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 120 }}>
          <AppText>{label}</AppText>
        </View>
        {preview || result ? null : (
          <Button
            variant="secondary"
            label={t('import.undo.action')}
            accessibilityLabel={t('a11y.itemAction', { action: t('import.undo.action'), item: label })}
            onPress={() => void open()}
            disabled={busy || !ctx.online}
          />
        )}
      </View>
      {failed ? <StatusBanner tone="error" message={t(FAILED_TEXT[failed])} /> : null}
      {result ? (
        <View accessibilityLiveRegion="polite" style={{ gap: theme.spacing.space1 }}>
          <AppText>{t('import.undo.done')}</AppText>
          <AppText>{t('import.undo.removedCount', { n: String(result.removedCount) })}</AppText>
          <AppText>{t('import.undo.protectedCount', { n: String(result.protectedCount) })}</AppText>
        </View>
      ) : preview ? (
        <>
          <AppText accessibilityRole="header" size={18}>
            {t('import.undo.title')}
          </AppText>
          <AppText>{t('import.undo.intro')}</AppText>
          {sessions(t('import.undo.removeHeading'), preview.removable)}
          {sessions(t('import.undo.protectHeading'), preview.protectedSessions)}
          {preview.removable.length === 0 ? <AppText>{t('import.undo.nothingToRemove')}</AppText> : null}
          <Button
            variant="destructive"
            label={t('import.undo.confirm')}
            onPress={() => void confirm()}
            disabled={busy || !ctx.online || preview.removable.length === 0}
          />
          {busy ? null : <Button variant="secondary" label={t('action.cancel')} onPress={() => setPreview(null)} />}
        </>
      ) : null}
    </View>
  );
}
