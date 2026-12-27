// CMP-134 WorkoutStartCard, the workout part of SCR-010 Journal today (F-018, F-019; screens.md SCR-010): "Începe
// antrenamentul" with no draft, "Continuă antrenamentul" with one, and the read-only unconfirmed card (RV3-003, UI-D21)
// whose "Încearcă din nou" resends the finish with its stored operation id (D-426, BR-019). The last confirmed session
// is one line under it; if that read fails the card still offers its action (SCR-010 Partial state). A start that
// meets a draft opens SCR-029 (BR-022, D-315).
import { useCallback, useEffect, useState, type ReactElement, useRef } from 'react';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { civilDateAt } from '@reps/shared/time';
import { Button, LoadingState, StatusTag, ReadError, useRetryName } from '../../../ui-kit/index.ts';
import type { WorkoutDraft, WorkoutSession } from '@reps/domain-strength/model';
import { ResumeOrDiscardDialog } from './ResumeOrDiscardDialog.tsx';
import { Problem, setsText, shortDate, useUnreadNotes, type StrengthContext } from './shared.tsx';
import './strength.css';

const READS_AT_ONCE = 6;

type DraftState = WorkoutDraft | null | 'loading' | 'unreadable';

export function WorkoutStartCard({ ctx }: { ctx: StrengthContext }): ReactElement {
  const { data, accountId, nav, now, zone, online } = ctx;
  const [draft, setDraft] = useState<DraftState>('loading');
  const [sessions, setSessions] = useState<WorkoutSession[] | 'failed'>([]);
  const [conflict, setConflict] = useState<WorkoutDraft | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const today = civilDateAt(now(), zone);
  const starting = useRef(false);
  const retryName = useRetryName(t('action.retry'));

  const unread = useUnreadNotes(ctx);
  const [noted, setNoted] = useState<WorkoutSession | null>(null);
  // Task 782: the card shows the newest session, so it reads one.
  const loadSessions = useCallback(
    () => data.listSessions(null, null, 1).then((r): WorkoutSession[] | 'failed' => (r.ok ? r.value : 'failed')),
    [data],
  );

  useEffect(() => {
    let live = true;
    void data.loadDraft(accountId).then((r) => live && setDraft(r.ok ? r.value : 'unreadable'));
    return () => {
      live = false;
    };
  }, [data, accountId]);

  useEffect(() => {
    let live = true;
    void loadSessions().then((found) => live && setSessions(found));
    return () => {
      live = false;
    };
  }, [loadSessions]);

  // Task 880: the newest session with an unread note reads only the unread sessions, a few at a time, unless the newest
  // session is one of them. A session that cannot be read is left out.
  const newest = sessions === 'failed' ? undefined : sessions[0];
  useEffect(() => {
    let live = true;
    const find = async () => {
      if (newest && unread.has(newest.id)) return newest;
      const ids = [...unread.keys()] as Uuid[];
      const found: WorkoutSession[] = [];
      for (let i = 0; i < ids.length && live; i += READS_AT_ONCE) {
        const read = await Promise.all(ids.slice(i, i + READS_AT_ONCE).map((id) => data.getSession(id)));
        for (const r of read) if (r.ok) found.push(r.value);
      }
      // Newest first as C-ST-12: session date, then confirmation time (D-350).
      found.sort((a, b) => b.sessionDate.localeCompare(a.sessionDate) || b.confirmedAt.localeCompare(a.confirmedAt));
      return found[0] ?? null;
    };
    void find().then((found) => live && setNoted(found));
    return () => {
      live = false;
    };
  }, [data, unread, newest]);

  const start = async () => {
    if (starting.current) return;
    starting.current = true;
    setMessage(null);
    const started = await data.startDraft({ accountId, now: now(), zone });
    starting.current = false;
    if (started.ok) return nav.go(nav.active);
    if (started.error.kind === 'session_active') return setConflict(started.error.draft);
    setMessage(
      started.error.kind === 'unreadable'
        ? t('workouts.draftUnreadable')
        : started.error.kind === 'id_unavailable'
          ? t('error.generic')
          : t('active.storageUnavailable'),
    );
  };

  const retry = async (frozen: WorkoutDraft) => {
    setMessage(null);
    setBusy(true);
    const outcome = await data.finishDraft(frozen, { now: now(), online });
    setBusy(false);
    switch (outcome.kind) {
      case 'superseded': {
        const found = await data.loadDraft(accountId);
        return setDraft(found.ok ? found.value : 'unreadable');
      }
      case 'finished':
      case 'already_confirmed':
        setDraft(null);
        setSessions(await loadSessions());
        return;
      case 'unconfirmed':
        setDraft(outcome.draft);
        return setMessage(t('active.unconfirmed'));
      case 'unauthenticated':
        // SM-3 row 18 (D-486): the draft stays frozen with its operation id; sign-in opens with the expired banner.
        setDraft(outcome.draft);
        return ctx.sessionEnded();
      case 'offline':
        return setMessage(t('active.offlineFinish'));
      case 'rejected':
        setDraft(outcome.draft);
        return setMessage(t(outcome.error.kind === 'consent_required' ? 'consent.required' : 'active.rejected'));
      case 'storage_unavailable':
        return setMessage(t('active.finishFailed'));
    }
  };

  const discardOther = async () => {
    if (!conflict) return;
    const done = await data.discardDraft(conflict);
    setConflict(null);
    if (!done.ok)
      return setMessage(t(done.error.kind === 'unconfirmed' ? 'active.unconfirmedNoDiscard' : 'active.discardFailed'));
    setDraft(null);
  };

  const reloadSessions = async () => {
    setSessions([]); // a second failure is announced again
    setSessions(await loadSessions());
  };

  const current = typeof draft === 'object' ? draft : null;
  const last = newest ?? null;
  const withNote = noted && unread.has(noted.id) ? noted : null;
  return (
    <div className="strength__card">
      {draft === 'loading' ? <LoadingState rows={1} /> : null}
      {draft === 'unreadable' ? <ReadError text={t('workouts.draftUnreadable')} /> : null}
      {current && current.status === 'unconfirmed' ? (
        <>
          <StatusTag tone="warn" text={t('workouts.unconfirmedCard')} />
          <p>{t('workouts.unconfirmedStartBlocked')}</p>
          <Button
            variant="secondary"
            busy={busy}
            onPress={() => void retry(current)}
            {...(retryName ? { accessibleName: retryName } : {})}
          >
            {t('action.retry')}
          </Button>
        </>
      ) : current ? (
        <a className="btn btn--secondary" href={nav.href(nav.active)}>
          <span className="btn__label">{t('journal.resumeWorkout')}</span>
        </a>
      ) : draft === null ? (
        <Button variant="secondary" onPress={() => void start()}>
          {t('journal.startWorkout')}
        </Button>
      ) : null}
      <Problem text={message} />
      {sessions === 'failed' ? <ReadError text={t('error.generic')} onRetry={() => void reloadSessions()} /> : null}
      {last ? (
        <p>
          {t('journal.lastSession', { date: shortDate(last.sessionDate, today), sets: setsText(last.sets.length) })}
        </p>
      ) : null}
      {withNote ? (
        <p>
          <a className="link" href={nav.href(nav.session(withNote.id))}>
            {t('journal.newNote')}
          </a>
        </p>
      ) : null}
      <ResumeOrDiscardDialog
        open={conflict !== null}
        unconfirmed={conflict?.status === 'unconfirmed'}
        onContinue={() => nav.go(nav.active)}
        onDiscard={() => void discardOther()}
        onClose={() => setConflict(null)}
      />
    </div>
  );
}
