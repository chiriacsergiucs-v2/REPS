// Import 5/5, result (SCR-054, F-023 A1, A2; SM-5 Imported; native). What was imported and what was not, with label-then-number
// copy so no plural agreement is needed (RV3-012). Reached only after the server confirmed (here or for an import resent at
// launch); a direct visit without a result goes back to step 1.
import { t } from '@reps/i18n';
import { AppText, Button, Card } from '@reps/ui-native';
import { useEffect, useRef } from 'react';
import { useStepRedirect, useTransferContext, WizardPage, type TransferContext } from './shared.tsx';
import { dropSentImport } from '@reps/domain-transfer';
import { useSentImport, useWizard } from './wizard-hooks.ts';

export function ResultScreen() {
  const host = useTransferContext();
  if ('redirect' in host) return host.redirect;
  return <ResultStep ctx={host.ctx} />;
}

function ResultStep({ ctx }: { ctx: TransferContext }) {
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
  useStepRedirect(ready, ctx.nav);
  if (!result) return null;

  return (
    <WizardPage step={5} heading={t('import.doneTitle')} back={() => ctx.nav.go(ctx.nav.home, { replace: true })}>
      <Card>
        <AppText accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t('import.doneSummary', { sets: String(result.importedCount), sessions: String(result.sessionIds.length) })}
        </AppText>
        <AppText>{t('import.notImported', { n: String(result.rowCount - result.importedCount) })}</AppText>
        <AppText>{t('import.dupSkipped', { n: String(result.duplicateCount) })}</AppText>
        {result.unresolvedLabels.length > 0 ? (
          <AppText>{t('import.unlinkedLabels', { labels: result.unresolvedLabels.join(', ') })}</AppText>
        ) : null}
      </Card>
      <Button label={t('import.seeWorkouts')} onPress={() => ctx.nav.go(ctx.nav.workouts, { replace: true })} />
    </WizardPage>
  );
}
