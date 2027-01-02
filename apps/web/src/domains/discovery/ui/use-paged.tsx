// A list read one page at a time (Task 1047): the first page on mount, then "Arată mai multe". A reload, also on
// refocus, reads again as many rows as are shown. Only the newest read is applied.
import { useCallback, useEffect, useRef, useState, type ReactElement, type RefObject } from 'react';
import { t } from '@reps/i18n';
import type { Page, PageCursor } from '@reps/domain-discovery/model';
import type { Result } from '@reps/shared/result';
import { Button, readFailureText, useRefocus } from '../../../ui-kit/index.ts';

const PAGE = 20;

type ReadFailure = Parameters<typeof readFailureText>[0];

export type Paged<T> = {
  state:
    | { status: 'loading' }
    | { status: 'error'; error: ReadFailure }
    | { status: 'ready'; rows: T[]; next: PageCursor | null };
  reload: () => void;
  more: () => void;
  busy: boolean;
  moreError: ReadFailure | null;
};

/** `read` must be stable (useCallback in the caller): a new function is a new read. */
export function usePaged<T>(
  read: (after: PageCursor | null, size: number) => Promise<Result<Page<T>, ReadFailure>>,
  idOf: (row: T) => string,
): [Paged<T>, RefObject<HTMLUListElement | null>] {
  const [state, setState] = useState<Paged<T>['state']>({ status: 'loading' });
  const [busy, setBusy] = useState(false);
  const [moreError, setMoreError] = useState<ReadFailure | null>(null);
  const [attempt, setAttempt] = useState(0);
  const newest = useRef(0);
  const depth = useRef(PAGE);
  useEffect(() => {
    const turn = ++newest.current;
    void read(null, depth.current).then((found) => {
      if (turn !== newest.current) return;
      setBusy(false);
      if (found.ok) setMoreError(null);
      // A refetch that fails keeps the rows already shown.
      setState((prev) =>
        found.ok
          ? { status: 'ready', ...found.value }
          : prev.status === 'ready'
            ? prev
            : { status: 'error', error: found.error },
      );
    });
  }, [read, attempt]);
  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  useRefocus(reload);

  // The last page removes the button: the focus it held goes to the first row that page added.
  const list = useRef<HTMLUListElement>(null);
  const firstAdded = useRef<number | null>(null);
  useEffect(() => {
    if (firstAdded.current === null) return;
    const row = list.current?.children[firstAdded.current];
    if (row instanceof HTMLElement && document.activeElement === document.body) (row.querySelector('a') ?? row).focus();
    firstAdded.current = null;
  }, [state]);

  const more = async () => {
    if (busy || state.status !== 'ready' || !state.next) return;
    const turn = ++newest.current;
    setBusy(true);
    setMoreError(null);
    const found = await read(state.next, PAGE);
    if (turn !== newest.current) return;
    setBusy(false);
    if (!found.ok) return setMoreError(found.error); // the rows already read stay
    const seen = new Set(state.rows.map(idOf));
    const rows = [...state.rows, ...found.value.rows.filter((row) => !seen.has(idOf(row)))];
    depth.current = rows.length;
    firstAdded.current = state.rows.length;
    setState({ status: 'ready', rows, next: found.value.next });
  };

  // The list element is apart from the state: focus moves to the first added row through it.
  return [{ state, reload, more: () => void more(), busy, moreError }, list];
}

export function MoreRows<T>({ paged }: { paged: Paged<T> }): ReactElement | null {
  const { state, busy, moreError, more } = paged;
  if (state.status !== 'ready' || !state.next) return null;
  return (
    <>
      {moreError ? (
        <p className="field__error" role="alert">
          {readFailureText(moreError)}
        </p>
      ) : null}
      <Button variant="secondary" busy={busy} onPress={more}>
        {moreError ? t('action.retry') : t('action.showMore')}
      </Button>
    </>
  );
}
