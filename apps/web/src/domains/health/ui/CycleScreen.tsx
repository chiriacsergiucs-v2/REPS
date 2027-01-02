// The athlete's cycle screen (Task 365; F-140, ADR-058): the cycle consent, the estimate, one day's entry, the history,
// sharing per trainer and the withdrawal. The database decides what is read and written (ADR-009).
import { useCallback, useState, type ReactElement } from 'react';
import { formatCivilDate, t } from '@reps/i18n';
import { tHealth } from '@reps/i18n/health';
import type { HealthData } from '@reps/domain-health/data';
import { consentStatus, type CycleEntry, type CycleEntryInput, type ShareParts } from '@reps/domain-health/model';
import type { AccountId } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate } from '@reps/shared/time';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  useFocusAfterRemoval,
  useLoad,
} from '../../../ui-kit/index.ts';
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
  privacyHref: string;
}

export function CycleScreen(props: CycleScreenProps): ReactElement {
  const { data } = props;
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

  return (
    <div className="screen health">
      <ScreenTitle>{tHealth('health.title')}</ScreenTitle>
      {failure ? (
        <p role="alert" className="field__error">
          {failure}
        </p>
      ) : null}
      <p role="status">{notice}</p>
      {consent.status === 'loading' ? <LoadingState rows={3} /> : null}
      {consent.status === 'error' ? <ReadError text={readFailureText(consent.error)} onRetry={reloadConsent} /> : null}
      {status === 'none' || status === 'withdrawn' ? (
        <section aria-labelledby="health-consent" className="card">
          <h2 id="health-consent">{tHealth('health.consent.title')}</h2>
          {status === 'withdrawn' ? <p>{tHealth('health.consent.withdrawn')}</p> : null}
          <p>{tHealth('health.consent.data')}</p>
          <p>{tHealth('health.consent.what')}</p>
          <p>{tHealth('health.consent.who')}</p>
          <p>{tHealth('health.consent.withdraw')}</p>
          <a className="link" href={props.privacyHref}>
            {t('legal.privacyLink')}
          </a>
          <Button variant="primary" busy={running === 'give'} onPress={() => act('give')}>
            {tHealth('health.consent.give')}
          </Button>
          {status === 'withdrawn' ? (
            <Button variant="danger" busy={running === 'deleteAll'} onPress={() => setAsking('deleteAll')}>
              {tHealth('health.deleteAll')}
            </Button>
          ) : null}
        </section>
      ) : null}
      {status === 'given' ? (
        <>
          <Journal key={erased} {...props} onConsentChange={reloadConsent} />
          <div className="health__actions health__actions--stacked">
            <Button variant="secondary" busy={running === 'withdraw'} onPress={() => setAsking('withdraw')}>
              {tHealth('health.consent.withdrawAction')}
            </Button>
            <Button variant="danger" busy={running === 'deleteAll'} onPress={() => setAsking('deleteAll')}>
              {tHealth('health.deleteAll')}
            </Button>
          </div>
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
    </div>
  );
}

/** What shows with a current consent. */
function Journal({
  data,
  accountId,
  today,
  trainers,
  onConsentChange,
}: CycleScreenProps & { onConsentChange(): void }): ReactElement {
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
  const [deleting, setDeleting] = useState<CycleEntry | null>(null);
  const [gone, setGone] = useState<CycleEntry | null>(null);
  const watchRemoval = useFocusAfterRemoval();

  if (loaded.status === 'loading') return <LoadingState rows={3} />;
  if (loaded.status === 'error') return <ReadError text={readFailureText(loaded.error)} onRetry={reload} />;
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
    // The row leaves with its delete button: focus goes to a neighbour, else to the history heading.
    watchRemoval(document.querySelector(`[data-row="${entry.id}"]`), () => document.getElementById('health-history'));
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
      {failure ? (
        <p role="alert" className="field__error">
          {failure}
        </p>
      ) : null}
      <p role="status">{notice}</p>
      <section aria-labelledby="health-estimate" className="card">
        <h2 id="health-estimate">{tHealth('health.estimate.title')}</h2>
        {estimate ? (
          <>
            <p>{tHealth('health.estimate.value', { date: formatCivilDate(estimate, 'long') })}</p>
            <p className="field__hint">{tHealth('health.estimate.note')}</p>
          </>
        ) : (
          <p>{tHealth('health.estimate.none')}</p>
        )}
      </section>
      <section aria-labelledby="health-entry" className="card">
        <h2 id="health-entry" tabIndex={-1}>
          {tHealth('health.entry.title')}
        </h2>
        <CycleEntryForm
          key={form.key}
          entries={entries}
          today={today}
          initialDate={form.date}
          busy={running === 'save'}
          onSave={save}
        />
      </section>
      <section aria-labelledby="health-history" className="card">
        <h2 id="health-history" tabIndex={-1}>
          {tHealth('health.history.title')}
        </h2>
        {entries.length === 0 ? <EmptyState text={tHealth('health.history.empty')} /> : null}
        <ul className="health__list">
          {entries.map((entry) => {
            const date = formatCivilDate(entry.journalDate, 'long');
            const item = (action: string) => t('a11y.itemAction', { action, item: date });
            return (
              <li key={entry.id} data-row={entry.id} className="health__item">
                <h3>{date}</h3>
                <p>{daySummary(entry)}</p>
                {entry.note ? <p className="health__note">{entry.note}</p> : null}
                <div className="health__actions health__actions--pair">
                  <Button
                    variant="secondary"
                    accessibleName={item(tHealth('health.history.edit'))}
                    onPress={() => {
                      open(entry.journalDate);
                      document.getElementById('health-entry')?.focus();
                    }}
                  >
                    {tHealth('health.history.edit')}
                  </Button>
                  <Button
                    variant="danger"
                    accessibleName={item(tHealth('health.history.delete'))}
                    onPress={() => setDeleting(entry)}
                  >
                    {tHealth('health.history.delete')}
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>
      <section aria-labelledby="health-share" className="card">
        <h2 id="health-share">{tHealth('health.share.title')}</h2>
        {trainers === null ? <LoadingState rows={1} /> : null}
        {trainers?.length === 0 ? <p>{tHealth('health.share.none')}</p> : null}
        {trainers?.map((trainer) => (
          <CycleSharing
            key={trainer.relationshipId}
            trainer={trainer}
            share={shares.find((s) => s.relationshipId === trainer.relationshipId)}
            busy={running === 'share'}
            onSave={(parts, baseRevision) => share(trainer.relationshipId, parts, baseRevision)}
          />
        ))}
      </section>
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
