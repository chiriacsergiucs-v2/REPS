// SCR-054 Import 5/5 — result (F-023 A1, A2; SM-5 Imported; screens.md). What was imported and what was not, with
// label-then-number copy so no plural agreement is needed (RV3-012, UIAC-SCR054-01). Reached only after the server
// confirmed (here or for an import resent at launch); a direct visit without a result goes back to SCR-050.
// Focus moves to the result's h2 on arrival.
import { useEffect, useRef, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { WizardPage, type TransferContext } from './shared.tsx';
import { dropSentImport, type TransferUndo } from '@reps/domain-transfer';
import { UndoImport } from './UndoImport.tsx';
import { useSentImport, useWizard } from './wizard-hooks.ts';
import './transfer.css';

/** `undo`: the undo action of Task 199; the app passes it only when F-023 is enabled, so without it nothing shows. */
export function ResultScreen({ ctx, undo }: { ctx: TransferContext; undo?: TransferUndo }): ReactElement | null {
  const state = useWizard(ctx.accountId);
  // The result of this session's import, or of one resent at launch and answered (G-075, D-427).
  const sent = useSentImport(ctx.accountId);
  const result = state.result ?? sent;
  const ready = result !== null;
  const showedSent = useRef(false);
  const showsSent = state.result === null && sent !== null;
  useEffect(() => {
    showedSent.current = showsSent;
  }, [showsSent]);
  useEffect(
    () => () => {
      if (showedSent.current) {
        dropSentImport(); // shown once, as the session's own result is
        void ctx.data.discardSentImport(ctx.accountId); // G-133: and the kept copy goes with it
      }
    },
    [ctx.data, ctx.accountId],
  );
  useEffect(() => {
    if (!ready) ctx.nav.go(ctx.nav.file, { replace: true });
  }, [ready, ctx.nav]);
  // Once on arrival only: a later render (`ctx.nav` is a new object each time) must not take the focus back.
  useEffect(() => {
    if (!ready) return;
    // In a microtask, so it runs after the shell has focused the h1 in this commit and before the person can act: the
    // result's heading says the import is done.
    let live = true;
    queueMicrotask(() => {
      if (live) document.querySelector<HTMLElement>('main h2')?.focus();
    });
    return () => {
      live = false;
    };
  }, [ready]);
  if (!ready || !result) return null;

  return (
    <WizardPage step={5} heading={t('import.doneTitle')}>
      <section className="card">
        <p role="status">
          {t('import.doneSummary', {
            sets: String(result.importedCount),
            sessions: String(result.sessionIds.length),
          })}
        </p>
        <ul className="import__summary">
          <li>{t('import.notImported', { n: String(result.rowCount - result.importedCount) })}</li>
          <li>{t('import.dupSkipped', { n: String(result.duplicateCount) })}</li>
          {result.unresolvedLabels.length > 0 ? (
            <li>{t('import.unlinkedLabels', { labels: result.unresolvedLabels.join(', ') })}</li>
          ) : null}
        </ul>
      </section>
      {undo ? <UndoImport ctx={ctx} undo={undo} batchId={result.batchId} sessionIds={result.sessionIds} /> : null}
      <a className="btn btn--primary" href={ctx.nav.href(ctx.nav.workouts)}>
        <span className="btn__label">{t('import.seeWorkouts')}</span>
      </a>
    </WizardPage>
  );
}
