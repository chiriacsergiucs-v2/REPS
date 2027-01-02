// RT-134 A received starter routine (Task 1042, F-066): review what a trainer's link shows and save a personal copy.
// Opening writes nothing; the database decides who reads and saves (ADR-009).
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { starterSaveText } from '@reps/app-core/coaching';
import { pendingKey, runWithPending } from '@reps/backend';
import { isStarterToken, type StarterLinks } from '@reps/domain-coaching';
import { tRoutines } from '@reps/i18n/routines';
import { tStarterRoutine } from '@reps/i18n/starter-routine';
import type { AccountId } from '@reps/shared/ids';
import { err } from '@reps/shared/result';
import {
  Button,
  CommandMessage,
  EmptyState,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  useFocusWhenLost,
  useLoad,
  type Message,
} from '../../../ui-kit/index.ts';
import './coaching.css';

export function StarterRoutineScreen({
  data,
  accountId,
  token,
  routinesHref,
}: {
  data: StarterLinks;
  accountId: AccountId;
  token: string;
  routinesHref: string;
}): ReactElement {
  const read = useCallback(
    async () => (isStarterToken(token) ? data.getStarterRoutine({ token }) : err({ kind: 'not_found' as const })),
    [data, token],
  );
  // No reread on focus: the version on screen is the one that gets saved.
  const [loaded, reload] = useLoad(read, { refocus: false });
  const [message, setMessage] = useState<Message | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);
  const inFlight = useRef(false);
  const routinesLink = useRef<HTMLAnchorElement>(null);
  const screen = useRef<HTMLDivElement>(null);
  useFocusWhenLost(done, () => routinesLink.current);

  const save = async (version: number): Promise<void> => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setMessage(null);
    const input = { token, version };
    const result = await runWithPending(
      pendingKey(accountId, 'coaching_save_starter_routine', token),
      input,
      (operationId) => data.saveStarterRoutine(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (result.ok) return setDone(true);
    if (result.error.kind === 'not_found') return setGone(true);
    setMessage({ tone: 'error', text: starterSaveText(result.error) });
    if (result.error.kind === 'stale_revision') reload();
  };

  const missing = gone || (loaded.status === 'error' && loaded.error.kind === 'not_found');
  // A save that finds the link gone takes the card and its button away.
  useFocusWhenLost(missing, () => screen.current?.querySelector('h1'));
  return (
    <div ref={screen} className="screen coaching">
      <ScreenTitle>{tStarterRoutine('starter.title')}</ScreenTitle>
      <div role="status">{missing ? <EmptyState text={tStarterRoutine('starter.gone')} /> : null}</div>
      {!missing && loaded.status === 'loading' ? <LoadingState rows={3} /> : null}
      {!missing && loaded.status === 'error' ? (
        <ReadError text={readFailureText(loaded.error)} onRetry={reload} />
      ) : null}
      {!missing && loaded.status === 'ready' ? (
        <section className="card coaching__composer" aria-labelledby="starter-name">
          <h2 id="starter-name">{loaded.value.name}</h2>
          <p className="coaching__hint">{tStarterRoutine('starter.copy')}</p>
          <ol className="coaching__composer">
            {loaded.value.exercises.map((exercise, index) => (
              <li key={index}>
                <strong>{exercise.name}</strong>
                <p className="coaching__meta">
                  {tRoutines('routines.line', { sets: String(exercise.sets), reps: String(exercise.reps) })}
                </p>
              </li>
            ))}
          </ol>
          {loaded.value.own ? <p>{tStarterRoutine('starter.own')}</p> : null}
          {!done && loaded.value.saved ? <p>{tStarterRoutine('starter.already')}</p> : null}
          <CommandMessage message={done ? { tone: 'ok', text: tStarterRoutine('starter.saved') } : message} />
          {done ? (
            <a ref={routinesLink} className="btn btn--primary" href={routinesHref}>
              <span className="btn__label">{tStarterRoutine('starter.routines')}</span>
            </a>
          ) : (
            <Button variant="primary" busy={busy} onPress={() => void save(loaded.value.version)}>
              {tStarterRoutine('starter.save')}
            </Button>
          )}
        </section>
      ) : null}
    </div>
  );
}
