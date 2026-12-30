// The native measurement list (Task 357, F-140; web: MeasurementListScreen): grouped by kind, delete with Undo. The list
// changes only after the database confirms.
import { bodyData, groupByKind, kindKey, measurementErrorKey, type Measurement } from '@reps/domain-body';
import { t } from '@reps/i18n';
import { tBody, type BodyKey } from '@reps/i18n/body';
import {
  AppText,
  BackControl,
  Button,
  List,
  ListRow,
  Screen,
  StatusBanner,
  TextButton,
  useTheme,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useState } from 'react';
import { AccessibilityInfo, Alert, View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useAccount } from '../../session/session.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { measurementHref } from '../routes.ts';
import { settingsBack } from '../settings/back.ts';
import { LoadingLine, Section } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { nameParts, valueText } from './format.ts';

export function MeasurementListScreen() {
  const theme = useTheme();
  const accountId = useAccount().id;
  const [load, reload] = useLoad(() => bodyData.listMeasurements({ accountId }), { key: accountId });
  const [message, setMessage] = useState<BodyKey | null>(null);
  const [undo, setUndo] = useState<{ id: Measurement['id']; revision: number } | null>(null);
  const [busy, once] = useSingleFlight();
  const entries = load.status === 'ready' ? load.value : null;

  const setDeleted = async (entryId: Measurement['id'], baseRevision: number, deleted: boolean) => {
    setMessage(null);
    const input = { entryId, baseRevision, deleted };
    const done = await runWithPending(
      pendingKey(accountId, 'body_set_measurement_deleted', entryId, deleted ? 'delete' : 'undo'),
      input,
      (operationId) => bodyData.setMeasurementDeleted(input, { operationId, accountId }),
    );
    if (done.ok) {
      setUndo(deleted ? { id: entryId, revision: done.value.revision } : null);
      if (deleted) AccessibilityInfo.announceForAccessibility(tBody('body.measure.deleted'));
    } else setMessage(measurementErrorKey(done.error));
    reload();
  };

  const confirmDelete = (m: Measurement) =>
    Alert.alert(tBody('body.measure.deleteName', nameParts(m)), undefined, [
      { text: t('action.cancel'), style: 'cancel' },
      { text: t('action.delete'), style: 'destructive', onPress: () => once(() => setDeleted(m.id, m.revision, true)) },
    ]);

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={settingsBack} />
      <AppText variant="title">{tBody('body.measure.title')}</AppText>
      <Button label={tBody('body.measure.add')} onPress={() => router.push(measurementHref(null))} />
      {message ? <StatusBanner tone="error" message={tBody(message)} /> : null}
      {undo ? (
        <List plain>
          <ListRow
            title={tBody('body.measure.deleted')}
            trailing={
              <TextButton
                label={tBody('body.measure.undo')}
                disabled={busy}
                onPress={() => once(() => setDeleted(undo.id, undo.revision, false))}
              />
            }
          />
        </List>
      ) : null}
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock error={load.error} onRetry={reload} /> : null}
      {entries && entries.length === 0 ? <AppText color="muted">{tBody('body.measure.empty')}</AppText> : null}
      {groupByKind(entries ?? []).map((group) => (
        <Section key={group.kind} title={tBody(kindKey(group.kind))}>
          {group.entries.map((m) => (
            <View key={m.id} style={{ gap: theme.spacing.space1 }}>
              <AppText>{`${valueText(m)} · ${nameParts(m).date}`}</AppText>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space4 }}>
                <TextButton
                  label={tBody('body.measure.editAction')}
                  accessibilityLabel={tBody('body.measure.editName', nameParts(m))}
                  onPress={() => router.push(measurementHref(m.id))}
                />
                <TextButton
                  label={tBody('body.measure.delete')}
                  accessibilityLabel={tBody('body.measure.deleteName', nameParts(m))}
                  disabled={busy}
                  onPress={() => confirmDelete(m)}
                />
              </View>
            </View>
          ))}
        </Section>
      ))}
    </Screen>
  );
}
