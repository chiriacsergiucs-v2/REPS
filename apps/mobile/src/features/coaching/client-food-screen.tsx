// A trainer's view of one client's food day (SCR-045 Client food day; F-090, F-017, F-021; native). One journal date of a
// client whose nutrition is shared, as an entry list with each entry's own value and unit and **no** total, count or average
// (BR-025, BR-048, AC-F090-07). The database decides what is readable (C-FO-08, row policy `private.can_read`, ADR-009); the
// screen passes the server-confirmed nutrition state, so a category that is not shared (or was revoked) shows the denied
// state and sends no entry request. Offline: nothing from cache (UI-D09, ADR-011). The result is stored with the client and
// date it belongs to, so another day or client reads as loading. The trainer's goal form (F-093) shows under the entries while nutrition is shared and the phone is online.
import { entryTime, foodTrainerReads } from '@reps/domain-food';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, Button, ListRow, OfflineBanner, Screen, StatusBanner, useTheme } from '@reps/ui-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useOnline } from '../../platform/network.ts';
import { energyText, entryName, portionText, shortDate } from '../food/shared.ts';
import { LoadingLine, RetryLine, useAccountGuard } from '../ui.tsx';
import { clientLabel, todayHere } from './format.ts';
import { TrainerGoalForm } from './TrainerGoalForm.tsx';
import { useTrainerConnection } from './use-trainer-connection.ts';
import { useLoad } from '../useLoad.ts';

export function ClientFoodDayScreen() {
  const guard = useAccountGuard();
  const theme = useTheme();
  const router = useRouter();
  const online = useOnline();
  const { relationshipId } = useLocalSearchParams<{ relationshipId: string }>();
  const [conn, reloadConn] = useTrainerConnection((relationshipId ?? '') as Uuid);
  const today = todayHere();
  const [date, setDate] = useState<CivilDate>(today);
  const clientId = conn.status === 'ready' ? conn.value.clientId : null;
  const shared = conn.status === 'ready' && conn.value.grants.nutrition.state === 'shared';
  // A null key (not shared, or offline) reads nothing and forgets the rows, so a re-share never shows the old ones
  // (BR-024, Task 798).
  const [load, reload] = useLoad(
    () => foodTrainerReads.getClientFoodDay({ clientId: clientId as NonNullable<typeof clientId>, date }),
    {
      key: clientId !== null && shared && online ? `${clientId}|${date}` : null,
    },
  );

  if ('redirect' in guard) return guard.redirect;
  const back = <Button variant="secondary" label={t('action.back')} onPress={() => router.back()} />;
  if (conn.status === 'loading') {
    return (
      <Screen>
        <LoadingLine />
      </Screen>
    );
  }
  if (conn.status === 'missing') {
    return (
      <Screen>
        {back}
        <StatusBanner tone="error" message={t('error.denied')} />
      </Screen>
    );
  }
  if (conn.status === 'error') {
    return (
      <Screen>
        {back}
        <RetryLine onRetry={reloadConn} error={conn.error} />
      </Screen>
    );
  }
  const c = conn.value;
  return (
    <Screen scroll>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      {back}
      <AppText accessibilityRole="header" variant="title">
        {t('tfood.title', { label: clientLabel(c) })}
      </AppText>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
        <Button variant="secondary" label={t('date.prevDay')} onPress={() => setDate(addDays(date, -1))} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <AppText>{shortDate(date, today)}</AppText>
        </View>
        <Button variant="secondary" label={t('date.nextDay')} onPress={() => setDate(addDays(date, 1))} />
      </View>
      {date !== today ? <Button variant="secondary" label={t('date.today')} onPress={() => setDate(today)} /> : null}
      {!shared ? (
        <StatusBanner tone="error" message={t('error.denied')} />
      ) : !online ? (
        <AppText>{t('client.offline')}</AppText>
      ) : load.status === 'loading' ? (
        <LoadingLine />
      ) : load.status === 'error' ? (
        <RetryLine onRetry={reload} error={load.error} />
      ) : load.value.length === 0 ? (
        <AppText color="muted">{t('food.day.empty')}</AppText>
      ) : (
        load.value.map((entry) => (
          <ListRow
            key={entry.id}
            title={entryName(entry)}
            subtitle={[
              entryTime(entry),
              portionText(entry),
              energyText(entry.energyValue, entry.energyUnit),
              entry.route === 'energy_only' ? t('food.entry.energyOnly') : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          />
        ))
      )}
      {shared && online && clientId !== null ? (
        <TrainerGoalForm accountId={guard.accountId} clientId={clientId} today={today} online={online} />
      ) : null}
    </Screen>
  );
}
