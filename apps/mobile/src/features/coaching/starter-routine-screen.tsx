// A received starter routine on the phone (web: coaching/ui/StarterRoutineScreen.tsx; Task 1042, F-066): paste the link,
// review what it shows and save a personal copy. Opening writes nothing; the database decides (ADR-009).
import { starterSaveText } from '@reps/app-core/coaching';
import { starterLinks, starterTokenFrom } from '@reps/domain-coaching';
import { t } from '@reps/i18n';
import { tRoutines } from '@reps/i18n/routines';
import { tStarterRoutine } from '@reps/i18n/starter-routine';
import type { AccountId } from '@reps/shared/ids';
import { AppText, BackControl, Button, Card, Screen, StatusBanner, TextField } from '@reps/ui-native';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { ROUTINES_HREF } from '../routes.ts';
import { LoadingLine, useAccountGuard } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';

export function StarterRoutineScreen() {
  const guard = useAccountGuard();
  if ('redirect' in guard) return guard.redirect;
  return <Starter accountId={guard.accountId} />;
}

function Starter({ accountId }: { accountId: AccountId }) {
  const [link, setLink] = useState('');
  const [token, setToken] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);

  const open = () => {
    const found = starterTokenFrom(link);
    setInvalid(found === null);
    setToken(found);
  };

  return (
    <Screen scroll>
      <BackControl
        label={t('action.back')}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(ROUTINES_HREF))}
      />
      <AppText accessibilityRole="header" variant="title">
        {tStarterRoutine('starter.title')}
      </AppText>
      <TextField
        label={tStarterRoutine('starter.field')}
        hint={tStarterRoutine('starter.fieldHint')}
        value={link}
        onChangeText={(value) => {
          setLink(value);
          setInvalid(false);
        }}
        autoCapitalize="none"
        autoComplete="off"
        autoCorrect={false}
        keyboardType="url"
        returnKeyType="go"
        onSubmitEditing={open}
        {...(invalid ? { errorText: tStarterRoutine('starter.fieldInvalid') } : {})}
      />
      <Button variant="secondary" label={tStarterRoutine('starter.open')} onPress={open} />
      {token === null ? null : <Review key={token} accountId={accountId} token={token} />}
    </Screen>
  );
}

function Review({ accountId, token }: { accountId: AccountId; token: string }) {
  // Keyed, so the routine is read again when the screen returns; a newer version answers `stale_revision` on save.
  const [loaded, reload] = useLoad(() => starterLinks.getStarterRoutine({ token }), { key: token });
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [gone, setGone] = useState(false);
  const inFlight = useRef(false);

  const save = async (version: number) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setProblem(null);
    const input = { token, version };
    const result = await runWithPending(
      pendingKey(accountId, 'coaching_save_starter_routine', token),
      input,
      (operationId) => starterLinks.saveStarterRoutine(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (result.ok) return setDone(true);
    if (result.error.kind === 'not_found') return setGone(true);
    setProblem(starterSaveText(result.error));
    if (result.error.kind === 'stale_revision') reload();
  };

  if (gone || (loaded.status === 'error' && loaded.error.kind === 'not_found')) {
    return <StatusBanner tone="error" message={tStarterRoutine('starter.gone')} />;
  }
  if (loaded.status === 'loading') return <LoadingLine />;
  if (loaded.status === 'error') return <RetryBlock error={loaded.error} onRetry={reload} />;
  const routine = loaded.value;
  return (
    <Card title={routine.name}>
      <AppText color="muted">{tStarterRoutine('starter.copy')}</AppText>
      {routine.exercises.map((exercise, index) => (
        <View key={index} accessible>
          <AppText weight="600">{exercise.name}</AppText>
          <AppText variant="caption" color="muted">
            {tRoutines('routines.line', { sets: String(exercise.sets), reps: String(exercise.reps) })}
          </AppText>
        </View>
      ))}
      {routine.own ? <AppText>{tStarterRoutine('starter.own')}</AppText> : null}
      {!done && routine.saved ? <AppText>{tStarterRoutine('starter.already')}</AppText> : null}
      {problem ? <StatusBanner tone="error" message={problem} /> : null}
      {done ? (
        <>
          <StatusBanner tone="info" message={tStarterRoutine('starter.saved')} />
          <Button label={tStarterRoutine('starter.routines')} onPress={() => router.dismissTo(ROUTINES_HREF)} />
        </>
      ) : (
        <Button label={tStarterRoutine('starter.save')} disabled={busy} onPress={() => void save(routine.version)} />
      )}
    </Card>
  );
}
