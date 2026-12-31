// A trainer's client page (SCR-042, F-090, F-021, F-068; native). The client's name and email, the preparation note, what the
// client shares now, and the workout sessions only while workouts are shared. Every read passes the database's
// `private.can_read` (ADR-009, BR-023): this screen only decides which read to send from the server-confirmed grants
// (C-CO-12), never what is allowed. Session rows show the date and the exercise names, never a count (BR-025, D-353).
// Offline, no client data is shown (ADR-011). A revocation seen on refocus removes the rows (BR-024). The client's food day
// (SCR-045) is its own screen (client-food-screen.tsx, Task 741); this page says whether the food journal is shared and links to it.
import type { Connection } from '@reps/domain-consent';
import { sessionExerciseNames, strengthTrainerReads, type WorkoutSession } from '@reps/domain-strength';
import { t } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import {
  AppText,
  BackControl,
  Button,
  List,
  ListRow,
  OfflineBanner,
  Screen,
  StatusBanner,
  useTheme,
} from '@reps/ui-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { clientFoodHref, clientSessionHref } from '../routes.ts';
import { LoadingLine, Section, useAccountGuard } from '../ui.tsx';
import { clientLabel, dayText, sharedText, todayHere } from './format.ts';
import { PreparationNote } from './prep-note.tsx';
import { useTrainerConnection } from './use-trainer-connection.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { useSingleFlight } from '../use-single-flight.ts';
import { readFailureText } from '../read-failure.ts';
import { endsAccess } from '../use-foreground.ts';

type Rows =
  | { status: 'loading' }
  | { status: 'ready'; value: WorkoutSession[] }
  | { status: 'error'; error: { readonly kind: string } };

export function ClientScreen({ cycle }: { cycle?: (clientId: AccountId, online: boolean) => ReactNode } = {}) {
  const guard = useAccountGuard();
  const { relationshipId } = useLocalSearchParams<{ relationshipId: string }>();
  const router = useRouter();
  const online = useOnline();
  const [conn, reload] = useTrainerConnection((relationshipId ?? '') as Uuid);
  if ('redirect' in guard) return guard.redirect;

  if (conn.status === 'loading') {
    return (
      <Screen>
        <BackControl label={t('action.back')} onPress={() => router.back()} />
        <LoadingLine />
      </Screen>
    );
  }
  if (conn.status === 'missing') {
    return (
      <Screen>
        <BackControl label={t('action.back')} onPress={() => router.back()} />
        <StatusBanner tone="error" message={t('error.denied')} />
      </Screen>
    );
  }
  if (conn.status === 'error') {
    return (
      <Screen>
        <BackControl label={t('action.back')} onPress={() => router.back()} />
        <RetryBlock onRetry={reload} error={conn.error} />
      </Screen>
    );
  }
  const c = conn.value;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      <View>
        <AppText accessibilityRole="header" variant="title">
          {clientLabel(c)}
        </AppText>
        <AppText color="muted">{c.clientEmail}</AppText>
      </View>
      <PreparationNote accountId={guard.accountId} relationshipId={c.relationshipId} />
      <AppText>{sharedText(c)}</AppText>
      <Workouts connection={c} online={online} />
      <Section title={t('client.food')}>
        <AppText>
          {!online
            ? t('client.offline')
            : c.grants.nutrition.state !== 'shared'
              ? t('client.foodNotShared')
              : t('conn.sharedWithYou', { categories: t('category.food') })}
        </AppText>
        {online && c.grants.nutrition.state === 'shared' ? (
          <Button
            variant="secondary"
            label={t('tfood.title', { label: clientLabel(c) })}
            onPress={() => router.push(clientFoodHref(c.relationshipId))}
          />
        ) : null}
      </Section>
      {cycle?.(c.clientId, online)}
    </Screen>
  );
}

/** Task 782: the session list reads a page of 20 and one more, which tells whether "more" shows (as the workouts list). */
const PAGE = 20;

function Workouts({ connection, online }: { connection: Connection; online: boolean }) {
  const router = useRouter();
  const theme = useTheme();
  const shared = connection.grants.workouts.state === 'shared';
  // BR-024: a share seen earlier and then confirmed revoked shows the denied line, and the rows go with it.
  const [rows, setRows] = useState<Rows>({ status: 'loading' });
  const [seenShared, setSeenShared] = useState(shared);
  const [revoked, setRevoked] = useState(false);
  if (seenShared !== shared) {
    setSeenShared(shared);
    setRevoked(!shared);
    if (!shared) setRows({ status: 'loading' }); // old rows never show again on a re-share, before the refetch answers
  }
  const [attempt, setAttempt] = useState(0);
  const [shown, setShown] = useState(PAGE);
  const readSize = useRef(PAGE + 1);
  const clientId = connection.clientId;
  const today = todayHere();
  // A "load more" answer is dropped when the list was read anew, revoked or left while it was in flight.
  const generation = useRef(0);
  const [loadingMore, once] = useSingleFlight();
  const [moreError, setMoreError] = useState<{ readonly kind: string } | null>(null);

  useEffect(() => {
    if (!shared || !online) return;
    let live = true;
    void strengthTrainerReads.listClientSessions(clientId, { limit: readSize.current }).then((found) => {
      if (!live) return;
      if (found.ok) return setRows({ status: 'ready', value: found.value });
      // Shown rows are read again only behind the screen (a new connection answer): a passing failure keeps them.
      const { error } = found;
      setRows((prev) => (prev.status === 'ready' && !endsAccess(error) ? prev : { status: 'error', error }));
    });
    return () => {
      live = false;
      generation.current += 1;
    };
  }, [clientId, shared, online, attempt, connection]);

  const showMore = async () => {
    const asked = generation.current;
    setMoreError(null);
    const size = shown + PAGE + 1;
    const found = await strengthTrainerReads.listClientSessions(clientId, { limit: size });
    if (generation.current !== asked) return;
    if (!found.ok) {
      // The rows already read stay, unless the answer ends the access.
      if (endsAccess(found.error)) return setRows({ status: 'error', error: found.error });
      return setMoreError(found.error);
    }
    readSize.current = size;
    setRows({ status: 'ready', value: found.value });
    setShown(size - 1);
  };

  return (
    <Section title={t('client.workouts')}>
      {!online ? (
        <AppText>{t('client.offline')}</AppText>
      ) : revoked ? (
        <StatusBanner tone="error" message={t('error.denied')} />
      ) : !shared ? (
        <AppText>{t('client.workoutsNotShared')}</AppText>
      ) : rows.status === 'loading' ? (
        <LoadingLine />
      ) : rows.status === 'error' ? (
        <RetryBlock
          error={rows.error}
          onRetry={() => {
            setMoreError(null);
            setRows({ status: 'loading' });
            setAttempt((n) => n + 1);
          }}
        />
      ) : rows.value.length === 0 ? (
        <AppText>{t('client.noSessions')}</AppText>
      ) : (
        <View style={{ gap: theme.spacing.space2 }}>
          <List>
            {rows.value.slice(0, shown).map((s) => (
              <ListRow
                key={s.id}
                title={dayText(s.sessionDate, today)}
                subtitle={sessionExerciseNames(s.sets)}
                onPress={() => router.push(clientSessionHref(connection.relationshipId, s.id))}
              />
            ))}
          </List>
          {moreError ? <StatusBanner tone="error" message={readFailureText(moreError)} /> : null}
          {rows.value.length > shown ? (
            <Button
              variant="secondary"
              label={t('workouts.loadMore')}
              disabled={loadingMore}
              onPress={() => once(showMore)}
            />
          ) : null}
        </View>
      )}
    </Section>
  );
}
