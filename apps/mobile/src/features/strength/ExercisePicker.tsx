// The phone's exercise picker (C-ST-02; web: ExercisePicker of dialogs.tsx), for the active workout and the routine editor (F-010, Task 767):
// search the person's exercises, pick one or create one by name.
import {
  backendEquipmentTags,
  filterByEquipment,
  findSameName,
  searchExerciseList,
  strengthData,
  type Exercise,
} from '@reps/domain-strength';
import { pluralText, t } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import { AppText, Button, List, ListRow, StatusBanner, TextField, useTheme } from '@reps/ui-native';
import { useEffect, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { readChosenPlace } from '../../platform/places.ts';
import { FEATURE_F_007, FEATURE_F_052 } from '../feature-constants.ts';
import { useJournalContext } from '../journal-context.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { ExerciseCatalog } from './ExerciseCatalog.tsx';
import { commandText } from './shared.ts';

/** C-ST-02 over the typed name: the exercises of the person, a search and the way to create one (online only). */
export function ExercisePicker(props: {
  exercises: Exercise[];
  online: boolean;
  onPick: (exercise: Exercise) => void;
  onCreated: (exercise: Exercise, warning?: string) => void;
  onClose: () => void;
  /** A failed read of the exercises, with its Retry: the sheet covers the screen's own message. */
  loadError?: ReactNode;
}) {
  const theme = useTheme();
  const { exercises, online, onPick, onCreated, onClose, loadError } = props;
  const { accountId } = useJournalContext();
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [creating, once] = useSingleFlight();
  const typed = query.trim();
  // F-052: the chosen place hides the exercises that need other equipment, as the web picker does.
  const [placeTags, setPlaceTags] = useState<ReadonlyArray<string> | null>(null);
  useEffect(() => {
    if (!FEATURE_F_052 || accountId === null) return;
    let live = true;
    void readChosenPlace(accountId).then(async (id) => {
      if (id === null) return;
      const found = await backendEquipmentTags.locations();
      const place = found.ok ? found.value.find((p) => p.id === id) : undefined;
      if (live && place) setPlaceTags(place.equipmentTags);
    });
    return () => {
      live = false;
    };
  }, [accountId]);
  const found = searchExerciseList(typed, exercises);
  const matches = placeTags === null ? found : filterByEquipment(found, placeTags);
  const hidden = found.length - matches.length;
  const exact = findSameName(typed, exercises);

  const create = async () => {
    if (accountId === null) return;
    if (!online) return setMessage(t('picker.offlineCreate'));
    const done = await runWithPending(pendingKey(accountId, 'strength_create_exercise'), typed, (operationId) =>
      strengthData.createExercise(typed, { operationId, accountId }),
    );
    if (!done.ok) return setMessage(commandText(done.error));
    onCreated(done.value.exercise);
  };

  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <TextField label={t('picker.search')} value={query} autoCapitalize="none" onChangeText={setQuery} />
      {loadError}
      {exercises.length === 0 && typed === '' && !loadError ? (
        <AppText color="muted">{t('picker.empty')}</AppText>
      ) : null}
      {typed !== '' && found.length === 0 ? <AppText color="muted">{t('picker.noMatch')}</AppText> : null}
      {hidden > 0 ? (
        <AppText variant="caption" color="muted">
          {pluralText(tPlaces('strength.location.hidden', { n: String(hidden) }), hidden)}
        </AppText>
      ) : null}
      <List>
        {matches.map((exercise) => (
          <ListRow key={exercise.id} title={exercise.name} onPress={() => onPick(exercise)} />
        ))}
      </List>
      {typed !== '' && !exact ? (
        <Button
          variant="secondary"
          label={t('picker.create', { name: typed })}
          disabled={creating}
          onPress={() => once(create)}
        />
      ) : null}
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {FEATURE_F_007 && accountId !== null ? (
        <ExerciseCatalog
          accountId={accountId}
          query={query}
          online={online}
          exercises={exercises}
          onCreated={onCreated}
        />
      ) : null}
      <Button variant="secondary" label={t('action.close')} onPress={onClose} />
    </View>
  );
}
