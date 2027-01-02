// The athlete's cycle screen (Task 365; F-140, ADR-058; native counterpart of the web CycleScreen): the cycle consent,
// the estimate, one day's entry, the history, sharing per trainer and the withdrawal. The database decides what is read
// and written (ADR-009).
import {
  consentStatus,
  type CycleEntry,
  type CycleEntryInput,
  type HealthData,
  type ShareParts,
} from '@reps/domain-health';
import { formatCivilDate, t } from '@reps/i18n';
import { tHealth } from '@reps/i18n/health';
import type { AccountId } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import {
  AppText,
  BackControl,
  Button,
  Card,
  ConfirmDialog,
  OfflineBanner,
  Screen,
  ScreenScrollRef,
  StatusBanner,
  useFormFocus,
  useTheme,
} from '@reps/ui-native';
import { useCallback, useRef, useState, type ComponentRef } from 'react';
import { View, type ScrollView } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine, Row } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { CycleEntryForm } from './CycleEntryForm.tsx';
import { CycleSharing, type CycleTrainer } from './CycleSharing.tsx';
import { daySummary } from '@reps/app-core/health';
import { useHealthCommand } from './shared.ts';

export interface CycleScreenProps {
  data: HealthData;
  accountId: AccountId;
  today: CivilDate;
  /** The connected trainers; null while they are not read. */
  trainers: ReadonlyArray<CycleTrainer> | null;
  onBack(): void;
  onPrivacy(): void;
}

export function CycleScreen(props: CycleScreenProps) {
  const { data } = props;
  const theme = useTheme();
  const online = useOnline();
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const [consent, reloadConsent] = useLoad(useCallback(() => data.getConsent(), [data]));
  const { run, running, failure } = useHealthCommand(props.accountId, reloadConsent);
  const [asking, setAsking] = useState<'withdraw' | 'deleteAll' | null>(null);
  const [notice, setNotice] = useState('');
  // A new number remounts the journal, so erased data leaves the screen.
  const [erased, setErased] = useState(0);
  const status = consent.status === 'ready' ? consentStatus(consent.value) : null;

  const act = (action: 'give' | 'withdraw' | 'deleteAll') => {
    setAsking(null);
    setNotice('');
    const command = {
      give: data.giveConsent,
      withdraw: data.withdrawConsent,
      deleteAll: data.deleteAll,
    }[action];
    void run(action, {}, (opts) => command.call(data, opts)).then((done) => {
      if (!done) return;
      if (action === 'deleteAll') {
        setNotice(tHealth('health.deleteAllDone'));
        setErased((n) => n + 1);
      }
      reloadConsent();
    });
  };
  const deleteAllButton = (
    <Button
      variant="danger"
      label={tHealth('health.deleteAll')}
      disabled={running === 'deleteAll'}
      onPress={() => setAsking('deleteAll')}
    />
  );

  return (
    <ScreenScrollRef.Provider value={scroll}>
      <Screen scroll>
        <BackControl label={t('action.back')} onPress={props.onBack} />
        {online ? null : <OfflineBanner message={t('banner.offline')} />}
        <AppText accessibilityRole="header" variant="title">
          {tHealth('health.title')}
        </AppText>
        {failure ? <StatusBanner tone="error" message={failure} /> : null}
        {notice ? <StatusBanner message={notice} /> : null}
        {consent.status === 'loading' ? <LoadingLine /> : null}
        {consent.status === 'error' ? <RetryBlock error={consent.error} onRetry={reloadConsent} /> : null}
        {status === 'none' || status === 'withdrawn' ? (
          <Card title={tHealth('health.consent.title')}>
            {status === 'withdrawn' ? <AppText>{tHealth('health.consent.withdrawn')}</AppText> : null}
            <AppText>{tHealth('health.consent.data')}</AppText>
            <AppText>{tHealth('health.consent.what')}</AppText>
            <AppText>{tHealth('health.consent.who')}</AppText>
            <AppText>{tHealth('health.consent.withdraw')}</AppText>
            <Button variant="secondary" label={t('legal.privacyLink')} onPress={props.onPrivacy} />
            <Button label={tHealth('health.consent.give')} disabled={running === 'give'} onPress={() => act('give')} />
            {status === 'withdrawn' ? deleteAllButton : null}
          </Card>
        ) : null}
        {status === 'given' ? (
          <>
            <Journal
              key={erased}
              {...props}
              onConsentChange={reloadConsent}
              onEdit={() => scroll.current?.scrollTo({ y: 0, animated: false })}
            />
            <View style={{ gap: theme.spacing.space2 }}>
              <Button
                variant="secondary"
                label={tHealth('health.consent.withdrawAction')}
                disabled={running === 'withdraw'}
                onPress={() => setAsking('withdraw')}
              />
              {deleteAllButton}
            </View>
          </>
        ) : null}
        <ConfirmDialog
          open={asking !== null}
          title={tHealth(asking === 'withdraw' ? 'health.consent.withdrawConfirm' : 'health.deleteAllConfirm')}
          confirmLabel={tHealth(asking === 'withdraw' ? 'health.consent.withdrawAction' : 'health.deleteAll')}
          cancelLabel={t('action.cancel')}
          tone="danger"
          onConfirm={() => asking && act(asking)}
          onCancel={() => setAsking(null)}
        />
      </Screen>
    </ScreenScrollRef.Provider>
  );
}

/** What shows with a current consent. */
function Journal({
  data,
  accountId,
  today,
  trainers,
  onConsentChange,
  onEdit,
}: CycleScreenProps & { onConsentChange(): void; onEdit(): void }) {
  const theme = useTheme();
  const [loaded, reload] = useLoad(
    useCallback(async () => {
      const [entries, estimate, shares] = await Promise.all([data.listEntries(), data.estimate(), data.listShares()]);
      if (!entries.ok) return entries;
      if (!estimate.ok) return estimate;
      if (!shares.ok) return shares;
      return ok({ entries: entries.value, estimate: estimate.value, shares: shares.value });
    }, [data]),
  );
  // A refusal can mean the consent was withdrawn elsewhere: both are read again.
  const { run, running, failure } = useHealthCommand(accountId, () => {
    onConsentChange();
    reload();
  });
  const [notice, setNotice] = useState('');
  // The day the form is opened on; a new number remounts it, after a save, a delete or "Modifică".
  const [form, setForm] = useState<{ date: CivilDate; key: number }>({ date: today, key: 0 });
  const [edited, setEdited] = useState<string | null>(null);
  const { headingRef } = useFormFocus(edited);
  const [deleting, setDeleting] = useState<CycleEntry | null>(null);
  const [gone, setGone] = useState<CycleEntry | null>(null);

  if (loaded.status === 'loading') return <LoadingLine />;
  if (loaded.status === 'error') return <RetryBlock error={loaded.error} onRetry={reload} />;
  const { estimate, shares } = loaded.value;
  // A day just deleted leaves at once, before the reload answers.
  const entries = loaded.value.entries.filter((e) => e.id !== gone?.id || e.revision !== gone.revision);

  const open = (date: CivilDate) => setForm((f) => ({ date, key: f.key + 1 }));
  const save = async (entry: CycleEntryInput, baseRevision: number) => {
    setNotice('');
    const done = await run('save', { entry, baseRevision }, (opts) => data.saveEntry({ entry, baseRevision }, opts));
    if (done) {
      setNotice(tHealth('health.entry.saved'));
      reload();
    }
    return done;
  };
  const remove = (entry: CycleEntry) => {
    setDeleting(null);
    setNotice('');
    const input = { entryId: entry.id, baseRevision: entry.revision };
    void run('delete', input, (opts) => data.deleteEntry(input, opts)).then((done) => {
      if (!done) return;
      setGone(entry);
      open(today);
      reload();
    });
  };
  const share = async (relationshipId: CycleTrainer['relationshipId'], parts: ShareParts, baseRevision: number) => {
    setNotice('');
    const input = { relationshipId, parts, baseRevision };
    const done = await run('share', input, (opts) => data.setSharing(input, opts));
    if (done) {
      setNotice(tHealth('health.share.saved'));
      reload();
    }
    return done;
  };

  return (
    <>
      {failure ? <StatusBanner tone="error" message={failure} /> : null}
      {notice ? <StatusBanner message={notice} /> : null}
      <Card title={tHealth('health.estimate.title')}>
        {estimate ? (
          <>
            <AppText>{tHealth('health.estimate.value', { date: formatCivilDate(estimate, 'long') })}</AppText>
            <AppText variant="caption" color="muted">
              {tHealth('health.estimate.note')}
            </AppText>
          </>
        ) : (
          <AppText>{tHealth('health.estimate.none')}</AppText>
        )}
      </Card>
      <Card>
        <AppText ref={headingRef} accessibilityRole="header">
          {tHealth('health.entry.title')}
        </AppText>
        <CycleEntryForm
          key={form.key}
          entries={entries}
          today={today}
          initialDate={form.date}
          busy={running === 'save'}
          onSave={save}
        />
      </Card>
      <Card title={tHealth('health.history.title')}>
        {entries.length === 0 ? <AppText>{tHealth('health.history.empty')}</AppText> : null}
        {entries.map((entry) => {
          const date = formatCivilDate(entry.journalDate, 'long');
          const item = (action: string) => t('a11y.itemAction', { action, item: date });
          return (
            <View key={entry.id} style={{ gap: theme.spacing.space2 }}>
              <AppText accessibilityRole="header">{date}</AppText>
              <AppText>{daySummary(entry)}</AppText>
              {entry.note ? <AppText color="muted">{entry.note}</AppText> : null}
              <Row>
                <Button
                  variant="secondary"
                  label={tHealth('health.history.edit')}
                  accessibilityLabel={item(tHealth('health.history.edit'))}
                  onPress={() => {
                    open(entry.journalDate);
                    setEdited(`${entry.id}:${form.key}`);
                    onEdit();
                  }}
                />
                <Button
                  variant="danger"
                  label={tHealth('health.history.delete')}
                  accessibilityLabel={item(tHealth('health.history.delete'))}
                  onPress={() => setDeleting(entry)}
                />
              </Row>
            </View>
          );
        })}
      </Card>
      <Card title={tHealth('health.share.title')}>
        {trainers === null ? <LoadingLine quiet /> : null}
        {trainers?.length === 0 ? <AppText>{tHealth('health.share.none')}</AppText> : null}
        {trainers?.map((trainer) => (
          <CycleSharing
            key={trainer.relationshipId}
            trainer={trainer}
            share={shares.find((s) => s.relationshipId === trainer.relationshipId)}
            busy={running === 'share'}
            onSave={(parts, baseRevision) => share(trainer.relationshipId, parts, baseRevision)}
          />
        ))}
      </Card>
      <ConfirmDialog
        open={deleting !== null}
        title={
          deleting
            ? tHealth('health.history.deleteConfirm', { date: formatCivilDate(deleting.journalDate, 'long') })
            : ''
        }
        confirmLabel={tHealth('health.history.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => deleting && remove(deleting)}
        onCancel={() => setDeleting(null)}
      />
    </>
  );
}
