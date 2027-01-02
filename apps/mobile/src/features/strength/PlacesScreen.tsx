// SCR-110 Training places and equipment (F-052; web: apps/web/src/domains/strength/ui/PlacesScreen.tsx): the person's
// places, the one chosen on this device, and its equipment tags; a place is renamed, or deleted after a confirmation.
// Owner-only. A stale answer reloads the places and says so (BR-020).
import { backendEquipmentTags, type StrengthError, type StrengthLocation } from '@reps/domain-strength';
import { pluralText, t } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import type { AccountId, OperationId } from '@reps/shared/ids';
import {
  AppText,
  BackControl,
  Button,
  Chip,
  ConfirmDialog,
  HeroImage,
  IconButton,
  List,
  ListRow,
  Screen,
  StatusBanner,
  Surface,
  TextField,
  useTheme,
} from '@reps/ui-native';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending, type CommandError } from '../../platform/journal.ts';
import { readChosenPlace, saveChosenPlace } from '../../platform/places.ts';
import { useJournalContext } from '../journal-context.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { strengthRoutes } from '../routes.ts';
import { LoadingLine } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { commandText } from './shared.ts';

export function PlacesScreen() {
  const theme = useTheme();
  const { accountId } = useJournalContext();
  const [places, reload] = useLoad(() => backendEquipmentTags.locations(), {
    key: accountId === null ? null : `${accountId}|places`,
    onUnauthenticated: strengthRoutes.signIn,
  });
  const [chosenId, setChosenId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [tag, setTag] = useState('');
  const [renaming, setRenaming] = useState<{ place: StrengthLocation; text: string } | null>(null);
  const [removing, setRemoving] = useState<StrengthLocation | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [status, setStatus] = useState('');
  const [tagUndo, setTagUndo] = useState<{ placeId: string; tag: string; at: number } | null>(null);
  const [busy, once] = useSingleFlight();

  useEffect(() => {
    if (accountId === null) return;
    let live = true;
    void readChosenPlace(accountId).then((id) => live && setChosenId(id));
    return () => {
      live = false;
    };
  }, [accountId]);

  if (accountId === null) return null;
  const account = accountId as AccountId;
  const rows = places.status === 'ready' ? places.value : [];
  const chosen = rows.find((p) => p.id === chosenId);

  const choose = (id: string | null) => {
    setChosenId(id);
    void saveChosenPlace(accountId, id);
  };

  /** Answers whether the command was done; a refusal is shown. */
  const send = async <T,>(
    command: string,
    input: object,
    call: (
      operationId: OperationId,
    ) => Promise<{ ok: true; value: T } | { ok: false; error: CommandError<StrengthError> }>,
    duplicate = '',
  ): Promise<{ value: T } | null> => {
    setProblem(null);
    setStatus('');
    const done = await runWithPending<T, StrengthError>(
      pendingKey(account, command, JSON.stringify(input)),
      input,
      call,
    );
    if (done.ok) return { value: done.value };
    const { error } = done;
    if (error.kind === 'unauthenticated') strengthRoutes.signIn();
    else if (error.kind === 'stale_revision' || error.kind === 'not_found') {
      reload();
      setProblem(tPlaces('strength.location.stale'));
    } else if (error.kind === 'invalid' && error.code === 'too_long') setProblem(tPlaces('strength.location.tooLong'));
    else if (error.kind === 'invalid' && String(error.code) === 'duplicate')
      setProblem(tPlaces('strength.location.exists', { name: duplicate }));
    else setProblem(commandText(error));
    return null;
  };

  const add = async () => {
    const text = name.trim();
    if (text === '') return setProblem(tPlaces('strength.location.required'));
    const done = await send('createLocation', { name: text }, (operationId) =>
      backendEquipmentTags.createLocation(text, { operationId, accountId: account }),
    );
    if (!done) return;
    setName('');
    choose(done.value.location.id);
    if (!done.value.created) setStatus(tPlaces('strength.location.exists', { name: done.value.location.name }));
    reload();
  };

  const saveTags = async (place: StrengthLocation, tags: string[], said: string) => {
    const input = { locationId: place.id, baseRevision: place.revision, tags };
    const done = await send('setLocationEquipment', input, (operationId) =>
      backendEquipmentTags.setLocationEquipment(input, { operationId, accountId: account }),
    );
    if (!done) return false;
    setTag('');
    setStatus(said);
    reload();
    return true;
  };

  const restoreTag = async (undo: { placeId: string; tag: string; at: number }) => {
    setTagUndo(null);
    const place = rows.find((p) => p.id === undo.placeId);
    if (!place || place.equipmentTags.includes(undo.tag)) return;
    const tags = [...place.equipmentTags];
    tags.splice(undo.at, 0, undo.tag);
    await saveTags(place, tags, '');
  };

  const removeTag = async (place: StrengthLocation, removed: string) => {
    const at = place.equipmentTags.indexOf(removed);
    setTagUndo(null);
    const saved = await saveTags(
      place,
      place.equipmentTags.filter((other) => other !== removed),
      tPlaces('strength.location.tagRemoved', { tag: removed }),
    );
    if (saved) setTagUndo({ placeId: place.id, tag: removed, at });
  };

  const rename = async () => {
    if (!renaming) return;
    const text = renaming.text.trim();
    if (text === '') return setProblem(tPlaces('strength.location.required'));
    const input = { locationId: renaming.place.id, baseRevision: renaming.place.revision, name: text };
    const done = await send(
      'renameLocation',
      input,
      (operationId) => backendEquipmentTags.renameLocation(input, { operationId, accountId: account }),
      text,
    );
    if (!done) return;
    setRenaming(null);
    reload();
  };

  const remove = async (place: StrengthLocation) => {
    const input = { locationId: place.id, baseRevision: place.revision };
    const done = await send('deleteLocation', input, (operationId) =>
      backendEquipmentTags.deleteLocation(input, { operationId, accountId: account }),
    );
    if (!done) return;
    if (chosenId === place.id) choose(null);
    setStatus(tPlaces('strength.location.deleted'));
    reload();
  };

  const card = { gap: theme.spacing.space2, padding: theme.spacing.space4 };
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={strengthRoutes.back} />
      <HeroImage art="locuri-de-antrenament" variant="banner" />
      <AppText accessibilityRole="header" variant="title">
        {tPlaces('strength.location.title')}
      </AppText>
      <AppText color="muted">{tPlaces('strength.location.intro')}</AppText>
      {problem ? <StatusBanner tone="error" message={problem} /> : null}
      <AppText accessibilityLiveRegion="polite">{status}</AppText>
      {tagUndo ? (
        <Button
          variant="secondary"
          label={t('action.undoDelete')}
          disabled={busy}
          onPress={() => once(() => restoreTag(tagUndo))}
        />
      ) : null}
      {places.status === 'loading' ? <LoadingLine /> : null}
      {places.status === 'error' ? (
        <RetryBlock text={tPlaces('strength.location.loadFailed')} onRetry={reload} />
      ) : null}
      {places.status === 'ready' && rows.length === 0 ? (
        <AppText color="muted">{tPlaces('strength.location.empty')}</AppText>
      ) : null}
      {rows.length > 0 ? (
        <Surface style={{ padding: theme.spacing.space4 }}>
          <List>
            {rows.map((place) => {
              const count = place.equipmentTags.length;
              const on = place.id === chosen?.id;
              const tags = pluralText(tPlaces('strength.location.tags', { n: String(count) }), count);
              return (
                <ListRow
                  key={place.id}
                  title={place.name}
                  subtitle={on ? `${tPlaces('strength.location.chosen')} · ${tags}` : tags}
                  onPress={() => choose(on ? null : place.id)}
                  trailing={
                    <View style={{ flexDirection: 'row' }}>
                      <IconButton
                        icon="pencil"
                        variant="plain"
                        label={tPlaces('strength.location.renameNamed', { name: place.name })}
                        onPress={() => setRenaming({ place, text: place.name })}
                      />
                      <IconButton
                        icon="trash"
                        variant="danger"
                        label={tPlaces('strength.location.deleteNamed', { name: place.name })}
                        onPress={() => setRemoving(place)}
                      />
                    </View>
                  }
                />
              );
            })}
          </List>
        </Surface>
      ) : null}
      {renaming ? (
        <Surface style={card}>
          <TextField
            label={tPlaces('strength.location.rename')}
            value={renaming.text}
            onChangeText={(text) => setRenaming({ ...renaming, text })}
          />
          <Button label={t('action.save')} disabled={busy} onPress={() => once(rename)} />
          <Button variant="secondary" label={t('action.cancel')} onPress={() => setRenaming(null)} />
        </Surface>
      ) : null}
      {places.status === 'ready' ? (
        <Surface style={card}>
          <TextField label={tPlaces('strength.location.name')} value={name} onChangeText={setName} />
          <Button label={tPlaces('strength.location.add')} disabled={busy} onPress={() => once(add)} />
        </Surface>
      ) : null}
      {chosen ? (
        <Surface style={card}>
          <AppText accessibilityRole="header">{tPlaces('strength.location.equipment', { name: chosen.name })}</AppText>
          {chosen.equipmentTags.length === 0 ? (
            <AppText color="muted">{tPlaces('strength.location.noTags')}</AppText>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
              {chosen.equipmentTags.map((each) => (
                <Chip
                  key={each}
                  text={tPlaces('strength.location.removeTag', { tag: each })}
                  onPress={() => once(() => removeTag(chosen, each))}
                />
              ))}
            </View>
          )}
          <AppText variant="caption" color="muted">
            {tPlaces('strength.location.note')}
          </AppText>
          <TextField label={tPlaces('strength.location.tag')} value={tag} onChangeText={setTag} />
          <Button
            variant="secondary"
            label={tPlaces('strength.location.addTag')}
            disabled={busy}
            onPress={() =>
              tag.trim() === ''
                ? setProblem(tPlaces('strength.location.required'))
                : once(() =>
                    saveTags(chosen, [...chosen.equipmentTags, tag.trim()], tPlaces('strength.location.saved')),
                  )
            }
          />
        </Surface>
      ) : null}
      <ConfirmDialog
        open={removing !== null}
        title={tPlaces('strength.location.delete')}
        {...(removing ? { body: tPlaces('strength.location.deleteConfirm', { name: removing.name }) } : {})}
        confirmLabel={t('action.delete')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          const place = removing;
          setRemoving(null);
          if (place) once(() => remove(place));
        }}
        onCancel={() => setRemoving(null)}
      />
    </Screen>
  );
}
