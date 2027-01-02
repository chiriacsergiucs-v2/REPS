// SCR-057 Health consent (F-001; WP-065, ADR-028, D-487, D-494): "Sunt de acord" gives consent to the text version shown
// (C-ID-07) and only a confirmed answer leaves the step (online-first, ADR-010); "Nu acum" leaves without giving it. The
// server refuses journal writes without consent whatever this screen shows (F-003). The controller line names the firm
// from the build (platform/controller.ts, EXPO_PUBLIC_CONTROLLER_NAME), like the privacy notice; until the owner sets a
// name it is the approved placeholder wording (D-491, D-502) (Task 799).
import { t, type MessageKey } from '@reps/i18n';
import { AppText, BackControl, Button, Card, Screen } from '@reps/ui-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { CONTROLLER_PLACEHOLDER } from '@reps/shared/controller';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { controller } from '../../platform/controller.ts';
import { useHealthConsent } from '../../session/health-consent.tsx';
import { useAccount, useSession } from '../../session/session.tsx';
import { isJournalPath } from './journal-paths.ts';

const TEXT: ReadonlyArray<MessageKey> = ['consent.intro', 'consent.purpose', 'consent.retention', 'consent.withdraw'];

/** The controller line: the firm's name from the build, else the approved placeholder wording; the web's twin. */
function controllerLine(): string {
  if (controller.ok && !controller.value.placeholders.includes('name')) {
    return t('consent.controllerNamed', { name: controller.value.name });
  }
  return t('consent.controller', { name: CONTROLLER_PLACEHOLDER.name });
}

export function ConsentStepScreen() {
  const router = useRouter();
  const { identity } = useSession();
  const account = useAccount();
  const { view, set } = useHealthConsent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<MessageKey | null>(null);

  // `next` is the journal route the gate came from: agreeing opens it, "Nu acum" opens the account (as on the web).
  const { next } = useLocalSearchParams<{ next?: string }>();
  const target = typeof next === 'string' && isJournalPath(next.split('?')[0] ?? '') ? next : null;
  const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));
  const notNow = () => (target === null ? back() : router.replace('/account'));

  const agree = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    // The operation id is kept until a definitive answer (BR-019); a consent given after a withdrawal is a new intent.
    const latest = view.status === 'loading' || view.status === 'unknown' ? null : view.latest;
    const given = await runWithPending(
      pendingKey(account.id, 'identity_give_consent'),
      { after: latest?.withdrawnAt ?? null },
      (operationId) => identity.giveHealthConsent({ operationId, accountId: account.id }),
    );
    setBusy(false);
    if (given.ok) {
      set(given.value);
      if (target === null) back();
      else router.replace(target as Href);
      return;
    }
    const kind = given.error.kind;
    if (kind === 'offline') setError('consent.offline');
    else if (kind === 'unconfirmed') setError('state.unconfirmed');
    else if (kind === 'invalid' && 'field' in given.error && given.error.field === 'textVersion')
      setError('consent.staleApp');
    else setError('error.generic');
  };

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={notNow} />
      <AppText variant="title" accessibilityRole="header">
        {t('consent.title')}
      </AppText>
      <Card>
        {TEXT.map((key) => (
          <AppText key={key}>{t(key)}</AppText>
        ))}
        <AppText>{controllerLine()}</AppText>
      </Card>
      {error ? <AppText accessibilityRole="alert">{t(error)}</AppText> : null}
      <Button label={busy ? t('state.loading') : t('consent.agree')} disabled={busy} onPress={() => void agree()} />
      <Button label={t('consent.notNow')} variant="secondary" onPress={notNow} />
    </Screen>
  );
}
