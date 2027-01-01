// SCR-042 Client page (trainer; F-090, F-021, F-068; screens.md): one accepted client of the signed-in trainer. The h1
// and the account email come first, then the preparation note `aside` (RV3-023), then a section per category. Every
// read passes `private.can_read` on the server (ADR-009, BR-023); this page only decides which read to send from the
// server-confirmed grants (C-CO-12). Session rows show the date and the exercise names, never a count (BR-025, D-353).
// Offline, no client data is shown from cache (ADR-011); a revocation seen on refetch removes the rows (BR-024).
// 390 px stacked; 1280 px the note and CMP-170 on the left (320 px), the sessions and food on the right (G-057).
import { BackButton } from './BackButton.tsx';
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { PreparationNotePanel, QuestionnairePanel } from '../domains/coaching/index.ts';
import { SharingSummary, sharedCategories, type Connection } from '../domains/consent/index.ts';
import { sessionExerciseNames, type WorkoutSession } from '../domains/strength/index.ts';
import { t } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { civilDateAt, type CivilDate, deviceZone } from '@reps/shared/time';
import {
  Button,
  DeniedState,
  EmptyState,
  lazySection,
  ListRow,
  LoadingState,
  readFailureText,
  useRefocus,
  ReadError,
  ScreenTitle,
} from '../ui-kit/index.ts';
import { href } from './router.tsx';
import { useOnlineStatus, useServices } from './services.tsx';
import { clientLabel, coachingSwitches, dayText } from './trainer-shared.ts';

// The client's shared cycle parts (F-140), in their own chunk (T-201).
const ClientCycle = __FEATURE_F_140__
  ? lazySection(() => import('./ClientCycle.tsx').then((m) => m.ClientCycle))
  : null;

export const clientPath = (relationshipId: string): string => `/conexiuni/client/${encodeURIComponent(relationshipId)}`;

type Conn =
  | { status: 'loading' }
  | { status: 'ready'; value: Connection }
  | { status: 'missing' }
  | { status: 'error'; error: { readonly kind: string } };

/** The pair as the trainer of it, refetched on focus; any other answer is "not found" (D-424). */
export function useTrainerConnection(relationshipId: Uuid): [Conn, () => void] {
  const { data } = useServices();
  const [state, setState] = useState<Conn>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    void data.consent.getConnection({ relationshipId }).then((found) => {
      if (!live) return;
      if (found.ok)
        setState(
          found.value.myPosition === 'trainer' ? { status: 'ready', value: found.value } : { status: 'missing' },
        );
      else if (found.error.kind === 'not_found') setState({ status: 'missing' });
      else {
        // A refetch that fails keeps the pair already shown, and with it the trainer's unsent text.
        setState((prev) =>
          prev.status === 'ready' && prev.value.relationshipId === relationshipId
            ? prev
            : { status: 'error', error: found.error },
        );
      }
    });
    return () => {
      live = false;
    };
  }, [data.consent, relationshipId, attempt]);
  useRefocus(() => setAttempt((n) => n + 1));
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return [state, reload];
}

/** A denial that replaces a whole screen: it keeps an h1 and names the document. */
export function DeniedScreen({ backTo }: { backTo: string }) {
  return (
    <div className="screen">
      <ScreenTitle>{t('conn.title')}</ScreenTitle>
      <DeniedState backTo={backTo} />
    </div>
  );
}

/** The connection could not be read: why, and a retry. */
export function ConnectionError({ error, onRetry }: { error: { readonly kind: string }; onRetry(): void }) {
  return (
    <div className="screen">
      <BackButton parent="/conexiuni" />
      <ScreenTitle>{t('conn.title')}</ScreenTitle>
      <ReadError text={readFailureText(error)} onRetry={onRetry} />
    </div>
  );
}

export function ClientPage({ relationshipId }: { relationshipId: Uuid }): ReactElement | null {
  const { account, now, data } = useServices();
  const online = useOnlineStatus();
  const [conn, reload] = useTrainerConnection(relationshipId);
  const today = civilDateAt(now(), deviceZone());
  const switches = coachingSwitches();

  if (!account) return null;
  if (conn.status === 'loading') return <LoadingState rows={3} />;
  if (conn.status === 'missing') return <DeniedScreen backTo={href('/conexiuni')} />;
  if (conn.status === 'error') return <ConnectionError error={conn.error} onRetry={reload} />;
  const c = conn.value;
  const label = clientLabel(c);
  return (
    <div className="screen client">
      <BackButton parent="/conexiuni" />
      <header className="client__head">
        <ScreenTitle>{label}</ScreenTitle>
        <p>{c.clientEmail}</p>
      </header>
      <div className="client__panes">
        <div className="client__pane">
          {switches.prep ? (
            <PreparationNotePanel data={data.coaching} accountId={account.id} relationshipId={c.relationshipId} />
          ) : null}
          {__FEATURE_F_073__ &&
          data.questionnaire &&
          (c.grants.workouts.state === 'shared' || c.grants.nutrition.state === 'shared') ? (
            <QuestionnairePanel
              data={data.questionnaire}
              accountId={account.id}
              relationshipId={c.relationshipId}
              online={online}
            />
          ) : null}
          {__FEATURE_F_140__ && ClientCycle ? (
            <ClientCycle clientId={c.clientId} today={today} online={online} />
          ) : null}
          {/* CMP-170: what the client shares now, from the server-confirmed grants (C-CO-12, D-322). */}
          <div className="card">
            <SharingSummary perspective="trainer" shared={sharedCategories(c.grants)} />
          </div>
        </div>
        <div className="client__pane">
          <Workouts connection={c} online={online} today={today} />
          <section className="client__section" aria-labelledby="client-food">
            <h2 id="client-food">{t('client.food')}</h2>
            {!online ? (
              <p>{t('client.offline')}</p>
            ) : c.grants.nutrition.state !== 'shared' ? (
              <p>{t('client.foodNotShared')}</p>
            ) : __FEATURE_F_017__ ? (
              <a className="link" href={href(`${clientPath(c.relationshipId)}/mancare/${today}`)}>
                {t('client.foodToday')}
              </a>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}

/** Task 782: the session list reads a page of 20 and one more, which tells whether "more" shows (as SCR-020). */
const PAGE = 20;

type Rows =
  | { status: 'loading' }
  | { status: 'ready'; value: WorkoutSession[] }
  | { status: 'error'; error: { readonly kind: string } };

function Workouts({ connection, online, today }: { connection: Connection; online: boolean; today: CivilDate }) {
  const { data } = useServices();
  const shared = connection.grants.workouts.state === 'shared';
  // BR-024: a share seen earlier and then confirmed revoked shows the denied line, and the cached rows go with it.
  const [seenShared, setSeenShared] = useState(shared);
  const [revoked, setRevoked] = useState(false);
  if (seenShared !== shared) {
    setSeenShared(shared);
    setRevoked(!shared);
  }
  const [rows, setRows] = useState<Rows>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState(PAGE);
  // The last page removes "load more": the focus it held goes to the first row that page added.
  const list = useRef<HTMLUListElement>(null);
  const firstAdded = useRef<number | null>(null);
  useEffect(() => {
    if (firstAdded.current === null || firstAdded.current >= shown) return;
    if (document.activeElement === document.body) list.current?.querySelectorAll('a')[firstAdded.current]?.focus();
    firstAdded.current = null;
  }, [shown, rows]);
  const readSize = useRef(PAGE + 1);
  // One "load more" at a time: a second press before the answer would count a page that was never read.
  const loadingMore = useRef(false);
  const [busy, setBusy] = useState(false);
  const [moreError, setMoreError] = useState<{ readonly kind: string } | null>(null);
  const clientId: AccountId = connection.clientId;

  useEffect(() => {
    if (!shared || !online) return;
    let live = true;
    void data.strengthTrainer.listClientSessions(clientId, { limit: readSize.current }).then((found) => {
      if (live) setRows(found.ok ? { status: 'ready', value: found.value } : { status: 'error', error: found.error });
    });
    return () => {
      live = false;
    };
  }, [clientId, shared, online, attempt, connection, data]);

  const retry = () => {
    setMoreError(null);
    setRows({ status: 'loading' });
    setAttempt((n) => n + 1);
  };

  const showMore = async () => {
    if (loadingMore.current) return;
    loadingMore.current = true;
    setBusy(true);
    setMoreError(null);
    const found = await data.strengthTrainer.listClientSessions(clientId, { limit: shown + PAGE + 1 });
    if (found.ok) {
      readSize.current = shown + PAGE + 1;
      setRows({ status: 'ready', value: found.value });
      firstAdded.current = shown;
      setShown((n) => n + PAGE);
    } else setMoreError(found.error); // the rows already read stay
    loadingMore.current = false;
    setBusy(false);
  };

  return (
    <section className="client__section" aria-labelledby="client-workouts">
      <h2 id="client-workouts">{t('client.workouts')}</h2>
      {!online ? (
        <p>{t('client.offline')}</p>
      ) : revoked ? (
        <p role="alert">{t('error.denied')}</p>
      ) : !shared ? (
        <p>{t('client.workoutsNotShared')}</p>
      ) : rows.status === 'loading' ? (
        <LoadingState rows={2} />
      ) : rows.status === 'error' ? (
        <ReadError text={readFailureText(rows.error)} onRetry={retry} />
      ) : rows.value.length === 0 ? (
        <EmptyState text={t('client.noSessions')} />
      ) : (
        <>
          <ul ref={list} className="list">
            {rows.value.slice(0, shown).map((s) => (
              <li key={s.id}>
                <ListRow
                  to={href(`${clientPath(connection.relationshipId)}/sesiune/${s.id}`)}
                  title={dayText(s.sessionDate, today)}
                  meta={sessionExerciseNames(s.sets)}
                />
              </li>
            ))}
          </ul>
          {moreError ? (
            <p className="field__error" role="alert">
              {readFailureText(moreError)}
            </p>
          ) : null}
          {rows.value.length > shown ? (
            <Button variant="secondary" busy={busy} onPress={() => void showMore()}>
              {t('workouts.loadMore')}
            </Button>
          ) : null}
        </>
      )}
    </section>
  );
}
