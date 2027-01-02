// The shared exercise catalog in the exercise picker (Task 932; F-007): the matches of the typed text, each with its
// equipment. Picking one creates the own exercise by name (C-ST-02) and, with F-052, saves its equipment (C-ST-47). A
// name the person already has is not listed: the own list above offers it.
import { useEffect, useState } from 'react';
import {
  backendEquipmentTags,
  findSameName,
  searchExerciseCatalog,
  strengthData,
  type CatalogExercise,
  type Exercise,
} from '@reps/domain-strength';
import { t } from '@reps/i18n';
import { equipmentWords, muscleWords, tExerciseCatalog } from '@reps/i18n/w2strength';
import { AppText, Card, List, ListRow, StatusBanner, TextButton } from '@reps/ui-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { FEATURE_F_052 } from '../feature-constants.ts';
import { RetryBlock } from '../RetryBlock.tsx';
import { useSingleFlight } from '../use-single-flight.ts';
import { CatalogDetailSheet } from './ExerciseCatalogDetail.tsx';
import { commandText } from './shared.ts';

export function ExerciseCatalog(props: {
  accountId: string;
  query: string;
  online: boolean;
  exercises: Exercise[];
  /** `warning`: already translated; the parent shows it, because picking closes this list. */
  onCreated: (exercise: Exercise, warning?: string) => void;
}) {
  const { query, online, exercises, onCreated } = props;
  const accountId = props.accountId as Parameters<typeof pendingKey>[0];
  // The rows with the text they answer, so rows of an earlier text are never shown.
  const [found, setFound] = useState<{ text: string; rows: CatalogExercise[]; failed: boolean }>({
    text: '',
    rows: [],
    failed: false,
  });
  const [attempt, setAttempt] = useState(0); // a retry reads the same text again
  const [message, setMessage] = useState<string | null>(null);
  const [about, setAbout] = useState<CatalogExercise | null>(null);
  const [busy, once] = useSingleFlight();
  const text = query.trim();

  useEffect(() => {
    let live = true;
    if (text.length < 2 || !online) return;
    // A short pause so a typed word is one read.
    const timer = setTimeout(() => {
      void searchExerciseCatalog(text).then((result) => {
        if (live) setFound({ text, rows: result.ok ? result.value : [], failed: !result.ok });
      });
    }, 300);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text, online, attempt]);

  const pick = async (entry: CatalogExercise) => {
    setMessage(null);
    const picked = { name: entry.name, catalogExerciseId: entry.id };
    const created = await runWithPending(pendingKey(accountId, 'strength_create_exercise'), picked, (operationId) =>
      strengthData.createExercise(entry.name, { operationId, accountId }, entry.id),
    );
    if (!created.ok) return setMessage(commandText(created.error));
    let { exercise } = created.value;
    let warning: string | undefined;
    const words = equipmentWords(entry.equipment);
    if (FEATURE_F_052 && words.length > 0 && !exercise.equipmentNeeded?.length) {
      const input = { exerciseId: exercise.id, baseRevision: exercise.revision, tags: words };
      const tagged = await runWithPending(
        pendingKey(accountId, 'strength_set_exercise_equipment', exercise.id),
        input,
        (operationId) => backendEquipmentTags.setExerciseEquipment(input, { operationId, accountId }),
      );
      // The exercise exists either way, so it is picked and the missing equipment is said.
      if (tagged.ok) exercise = tagged.value;
      else warning = tExerciseCatalog('picker.catalog.equipmentFailed');
    }
    onCreated(exercise, warning);
  };

  const answered = online && text.length >= 2 && found.text === text;
  const shown = (answered ? found.rows : []).filter((entry) => !findSameName(entry.name, exercises));
  const retry = () => {
    setFound({ text: '', rows: [], failed: false });
    setAttempt((n) => n + 1);
  };
  return (
    <>
      {answered && found.failed ? <RetryBlock text={t('error.generic')} onRetry={retry} /> : null}
      {shown.length > 0 ? (
        <>
          <Card title={tExerciseCatalog('picker.catalog.title')}>
            <List plain>
              {shown.map((entry) => (
                <ListRow
                  key={entry.id}
                  title={entry.name}
                  subtitle={[...muscleWords(entry.muscles ?? []), ...equipmentWords(entry.equipment)].join(' · ')}
                  onPress={() => {
                    if (!busy) once(() => pick(entry));
                  }}
                  trailing={
                    <TextButton
                      label={tExerciseCatalog('detail.about')}
                      accessibilityLabel={[tExerciseCatalog('detail.about'), entry.name].join(': ')}
                      onPress={() => setAbout(entry)}
                    />
                  }
                />
              ))}
            </List>
            <AppText color="muted">{tExerciseCatalog('picker.catalog.attribution')}</AppText>
          </Card>
        </>
      ) : null}
      {message ? <StatusBanner tone="error" message={message} /> : null}
      {about ? <CatalogDetailSheet id={about.id} name={about.name} onClose={() => setAbout(null)} /> : null}
    </>
  );
}
