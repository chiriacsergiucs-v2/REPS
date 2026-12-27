// Care Circle, the list (Task 391): the circles of the signed-in person, a new child profile and joining by code. A
// profile has no name (child data), so it is shown by its position in the list.
import { useCallback, useState, type FormEvent, type ReactElement } from 'react';
import { circleErrorKey, type CircleData } from '@reps/domain-consent';
import { pendingKey, runWithPending, type CommandError } from '@reps/backend';
import { tCircle } from '@reps/i18n/circle';
import type { AccountId, OperationId } from '@reps/shared/ids';
import type { Result } from '@reps/shared/result';
import { Button, EmptyState, LoadingState, TextField, useLoad, ScreenTitle } from '../../../ui-kit/index.ts';
import { RetryBlock } from './parts.tsx';

export interface CircleScreenProps {
  data: CircleData;
  accountId: AccountId;
  circleHref: (circleId: string) => string;
}

export function CircleScreen({ data, accountId, circleHref }: CircleScreenProps): ReactElement {
  const [list, reload] = useLoad(useCallback(() => data.listCircles(), [data]));
  const [role, setRole] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState<'create' | 'join' | null>(null);
  const [problem, setProblem] = useState<{ form: 'create' | 'join'; text: string } | null>(null);

  // A retry of the same input resends the held operation id (G-027).
  const run = async <E extends { kind: string; field?: string }>(
    form: 'create' | 'join',
    event: FormEvent,
    input: unknown,
    send: (operationId: OperationId) => Promise<Result<unknown, CommandError<E>>>,
  ) => {
    event.preventDefault();
    if (busy) return;
    setBusy(form);
    setProblem(null);
    const result = await runWithPending(pendingKey(accountId, 'circle', form), input, send);
    setBusy(null);
    if (!result.ok)
      return setProblem({ form, text: tCircle(circleErrorKey(result.error, form === 'join' ? 'join' : undefined)) });
    if (form === 'create') setRole('');
    else setCode('');
    reload();
  };

  return (
    <div className="screen consent">
      <ScreenTitle>{tCircle('circle.title')}</ScreenTitle>
      {list.status === 'loading' ? <LoadingState rows={2} /> : null}
      {list.status === 'error' ? <RetryBlock onRetry={reload} error={list.error} /> : null}
      {list.status === 'ready' && list.value.length === 0 ? <EmptyState text={tCircle('circle.empty')} /> : null}
      {list.status === 'ready' && list.value.length > 0 ? (
        <ul className="consent__list">
          {list.value.map((circle, index) => (
            <li key={circle.id} className="consent__invitation">
              <a href={circleHref(circle.id)}>{tCircle('circle.profile', { n: String(index + 1) })}</a>
              <p className="consent__meta">{tCircle('circle.myRole', { role: circle.myRole })}</p>
            </li>
          ))}
        </ul>
      ) : null}
      <form
        className="consent__form"
        onSubmit={(e) =>
          void run('create', e, { role }, (operationId) => data.createCircle({ role }, { operationId, accountId }))
        }
      >
        <h2>{tCircle('circle.create')}</h2>
        <TextField label={tCircle('circle.role')} value={role} onChange={setRole} maxLength={64} />
        {problem?.form === 'create' ? <p role="alert">{problem.text}</p> : null}
        <Button variant="primary" type="submit" busy={busy === 'create'} locked={busy !== null}>
          {tCircle('circle.create')}
        </Button>
      </form>
      <form
        className="consent__form"
        onSubmit={(e) =>
          void run('join', e, { code }, (operationId) => data.acceptInvitation({ code }, { operationId }))
        }
      >
        <h2>{tCircle('circle.join')}</h2>
        <TextField
          label={tCircle('circle.code')}
          value={code}
          onChange={setCode}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
        />
        {problem?.form === 'join' ? <p role="alert">{problem.text}</p> : null}
        <Button variant="secondary" type="submit" busy={busy === 'join'} locked={busy !== null}>
          {tCircle('circle.joinAction')}
        </Button>
      </form>
    </div>
  );
}
