// The undo action of SCR-054 (Task 199 over Task 198; PF-120): "Desfă importul" opens a preview of what the undo will
// remove (sessions untouched since the import) and what stays (sessions the client revised), and a confirm sends the
// command. The database decides and answers with ids and counts (C-TR-12); this screen only shows. The action exists
// only when the app passes `undo` (the app passes it inside the F-023 branch, so a build without F-023 holds none of it,
// T-201). Typed refusals have their own text (QG-15); nothing is clamped or hidden. Texts through t() (QG-07).
import { useRef, useState, type ReactElement } from 'react';
import { formatCivilDate, t } from '@reps/i18n';
import { pendingKey, runWithPending } from '@reps/backend';
import type { TransferUndo, UndoPreview, UndoResult, UndoSession } from '@reps/domain-transfer';
import type { Uuid } from '@reps/shared/ids';
import { Button, LoadingState, useFocusWhenLost } from '../../../ui-kit/index.ts';
import { pluralText, type TransferContext } from './shared.tsx';
import './transfer.css';

type State =
  | { phase: 'idle'; failed?: 'preview' | 'undo' | 'denied' | 'consent' | 'offline' }
  | { phase: 'loading' }
  | { phase: 'preview'; preview: UndoPreview; failed?: 'undo' | 'denied' | 'consent' | 'offline' }
  | { phase: 'sending'; preview: UndoPreview }
  | { phase: 'done'; result: UndoResult };

function SessionList({ heading, sessions }: { heading: string; sessions: UndoSession[] }): ReactElement | null {
  if (sessions.length === 0) return null;
  return (
    <section aria-label={heading}>
      <h3>{heading}</h3>
      <ul>
        {sessions.map((s) => (
          <li key={s.sessionId}>
            {t('import.undo.session', {
              date: formatCivilDate(s.sessionDate, 'short'),
              sets: pluralText(t('import.undo.sets', { count: String(s.setCount) }), s.setCount),
            })}
          </li>
        ))}
      </ul>
    </section>
  );
}

const FAILED_TEXT = {
  preview: 'import.undo.previewFailed',
  undo: 'import.undo.failed',
  denied: 'import.undo.denied',
  consent: 'consent.required',
  offline: 'import.needsOnline',
} as const;

export function UndoImport({
  ctx,
  undo,
  batchId,
  sessionIds,
  item,
}: {
  ctx: TransferContext;
  undo: TransferUndo;
  batchId: Uuid;
  sessionIds: readonly Uuid[];
  /** Which import, where a list holds several undo actions. */
  item?: string;
}): ReactElement {
  const named = item === undefined ? undefined : t('a11y.itemAction', { action: t('import.undo.action'), item });
  const regionName = named ?? t('import.undo.action');
  const [state, setState] = useState<State>({ phase: 'idle' });

  // Each phase replaces the focused button: the new result, heading or action takes focus.
  const box = useRef<HTMLElement>(null);
  useFocusWhenLost(
    state.phase === 'done' ? 'done' : state.phase === 'idle' || state.phase === 'loading' ? 'idle' : 'preview',
    () => box.current?.querySelector<HTMLElement>('p[role="status"]:not(:empty), h2, button'),
  );

  const open = async (): Promise<void> => {
    setState({ phase: 'loading' });
    const read = await undo.previewUndo(sessionIds);
    setState(read.ok ? { phase: 'preview', preview: read.value } : { phase: 'idle', failed: 'preview' });
  };

  const confirm = async (preview: UndoPreview): Promise<void> => {
    setState({ phase: 'sending', preview });
    const key = pendingKey(ctx.accountId, 'transfer_undo_import', batchId);
    const answer = await runWithPending(key, { batchId }, (operationId) =>
      undo.undoImport(batchId, { operationId, accountId: ctx.accountId }),
    );
    if (answer.ok) return setState({ phase: 'done', result: answer.value });
    const kind = answer.error.kind;
    const failed =
      kind === 'denied' ? 'denied' : kind === 'consent_required' ? 'consent' : kind === 'offline' ? 'offline' : 'undo';
    setState({ phase: 'preview', preview, failed });
  };

  // One live region for every phase, kept mounted so that the result put into it is announced.
  const status = (
    <p key="status" role="status" tabIndex={-1}>
      {state.phase === 'done' ? t('import.undo.done') : null}
    </p>
  );

  if (state.phase === 'done') {
    return (
      <section ref={box} className="card import__undo" aria-label={regionName}>
        {status}
        <ul>
          <li>{t('import.undo.removedCount', { n: String(state.result.removedCount) })}</li>
          <li>{t('import.undo.protectedCount', { n: String(state.result.protectedCount) })}</li>
        </ul>
      </section>
    );
  }

  if (state.phase === 'idle' || state.phase === 'loading') {
    return (
      <section ref={box} className="card import__undo" aria-label={regionName}>
        {status}
        {state.phase === 'idle' && state.failed ? <p role="alert">{t(FAILED_TEXT[state.failed])}</p> : null}
        {state.phase === 'loading' ? <LoadingState rows={2} /> : null}
        <Button
          variant="secondary"
          {...(named === undefined ? {} : { accessibleName: named })}
          onPress={() => void open()}
          busy={state.phase === 'loading'}
          {...(ctx.online ? {} : { blockedReason: t('import.needsOnline') })}
        >
          {t('import.undo.action')}
        </Button>
      </section>
    );
  }

  const { preview } = state;
  const sending = state.phase === 'sending';
  const headingId = `import-undo-${batchId}`;
  return (
    <section ref={box} className="card import__undo" aria-labelledby={headingId}>
      {status}
      <h2 id={headingId} tabIndex={-1}>
        {t('import.undo.title')}
      </h2>
      <p>{t('import.undo.intro')}</p>
      {state.phase === 'preview' && state.failed ? <p role="alert">{t(FAILED_TEXT[state.failed])}</p> : null}
      <SessionList heading={t('import.undo.removeHeading')} sessions={preview.removable} />
      <SessionList heading={t('import.undo.protectHeading')} sessions={preview.protectedSessions} />
      {preview.removable.length === 0 ? <p>{t('import.undo.nothingToRemove')}</p> : null}
      <Button
        variant="danger"
        onPress={() => void confirm(preview)}
        busy={sending}
        {...(preview.removable.length === 0
          ? { blockedReason: t('import.undo.nothingToRemove') }
          : !ctx.online
            ? { blockedReason: t('import.needsOnline') }
            : {})}
      >
        {t('import.undo.confirm')}
      </Button>
      {sending ? null : (
        <Button variant="text" onPress={() => setState({ phase: 'idle' })}>
          {t('action.cancel')}
        </Button>
      )}
    </section>
  );
}
