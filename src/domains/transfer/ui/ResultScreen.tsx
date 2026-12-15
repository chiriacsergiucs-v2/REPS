// SCR-054 Import 5/5 — result (F-023 A1, A2; SM-5 Imported; screens.md). What was imported and what was not, with
// label-then-number copy so no plural agreement is needed (RV3-012, UIAC-SCR054-01). Reached only after the server
// confirmed (here or for an import resent at launch); a direct visit without a result goes back to SCR-050. Focus moves to the h1 on arrival.
import { useEffect, useRef, type ReactElement } from 'react';
import { t } from '../../../platform/i18n/index.ts';
import { WizardPage, type TransferContext } from './shared.tsx';
import { dropSentImport, useSentImport, useWizard } from './wizard.ts';
import './transfer.css';

export function ResultScreen({ ctx }: { ctx: TransferContext }): ReactElement | null {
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
    else document.querySelector<HTMLElement>('main h1')?.focus();
  }, [ready, ctx.nav]);
  if (!ready || !result) return null;

  return (
    <WizardPage ctx={ctx} step={5} heading={t('import.doneTitle')} back={ctx.nav.account}>
      <p className="visually-hidden" role="status">
        {t('import.doneSummary', {
          sets: String(result.importedCount),
          sessions: String(result.sessionIds.length),
        })}
      </p>
      <dl className="import__counts" aria-hidden="true">
        <div>
          <dt>{t('import.result.sets')}</dt>
          <dd className="key-number num">{result.importedCount}</dd>
        </div>
        <div>
          <dt>{t('import.result.sessions')}</dt>
          <dd className="key-number num">{result.sessionIds.length}</dd>
        </div>
      </dl>
      <ul className="import__summary">
        <li>{t('import.notImported', { n: String(result.rowCount - result.importedCount) })}</li>
        <li>{t('import.dupSkipped', { n: String(result.duplicateCount) })}</li>
        {result.unresolvedLabels.length > 0 ? (
          <li>{t('import.unlinkedLabels', { labels: result.unresolvedLabels.join(', ') })}</li>
        ) : null}
      </ul>
      <a className="btn btn--primary import__primary" href={ctx.nav.href(ctx.nav.workouts)}>
        <span className="btn__label">{t('import.seeWorkouts')}</span>
      </a>
    </WizardPage>
  );
}
