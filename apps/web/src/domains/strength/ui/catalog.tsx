// The shared exercise catalog in the exercise picker (Task 932; F-007): the matches of the typed text, each with its
// equipment. Picking one creates the own exercise by name (C-ST-02) and, where F-052 passes `tags`, saves its equipment
// (C-ST-47). A name the person already has is not listed: the own list above offers it.
import { useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { catalogCountText, equipmentWords, muscleWords, tExerciseCatalog } from '@reps/i18n/w2strength';
import {
  searchExerciseCatalog,
  type CatalogExercise,
  type EquipmentTagServer,
  type Exercise,
} from '@reps/domain-strength';
import { findSameName } from '@reps/domain-strength/model';
import { Button, ReadError, useToast } from '../../../ui-kit/index.ts';
import { CatalogDetailDialog } from './catalog-detail.tsx';
import { commandText, Problem, sendOnce, type StrengthContext } from './shared.tsx';

export type CatalogProps = {
  ctx: StrengthContext;
  query: string;
  exercises: ReadonlyArray<Exercise>;
  onCreated: (exercise: Exercise) => void;
};

/** The catalog list bound to its equipment command; `tags` is left out while F-052 is off. */
export function catalogParts(tags?: EquipmentTagServer): ComponentType<CatalogProps> {
  return function Catalog({ ctx, query, exercises, onCreated }: CatalogProps): ReactElement {
    // The rows with the text they answer, so rows of an earlier text are never shown.
    const [found, setFound] = useState<{ text: string; rows: CatalogExercise[]; failed: boolean }>({
      text: '',
      rows: [],
      failed: false,
    });
    const [attempt, setAttempt] = useState(0); // a retry reads the same text again
    const [picking, setPicking] = useState<string | null>(null); // the id of the row being added
    const [error, setError] = useState<string | null>(null);
    const [about, setAbout] = useState<CatalogExercise | null>(null);
    const toast = useToast();
    const text = query.trim();

    useEffect(() => {
      let live = true;
      if (text.length < 2 || !ctx.online) return;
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
    }, [text, ctx.online, attempt]);

    const pick = async (entry: CatalogExercise): Promise<void> => {
      if (picking !== null) return;
      setPicking(entry.id);
      setError(null);
      const input = { name: entry.name, catalogExerciseId: entry.id };
      const created = await sendOnce(ctx.accountId, 'createExercise', input, (o) =>
        ctx.data.createExercise(entry.name, o, entry.id),
      );
      if (!created.ok) {
        setPicking(null);
        return setError(commandText(created.error));
      }
      let { exercise } = created.value;
      const words = equipmentWords(entry.equipment);
      if (tags && words.length > 0 && !exercise.equipmentNeeded?.length) {
        const input = { exerciseId: exercise.id, baseRevision: exercise.revision, tags: words };
        const tagged = await sendOnce(ctx.accountId, `setExerciseEquipment:${exercise.id}`, input, (o) =>
          tags.setExerciseEquipment(input, o),
        );
        // The exercise exists either way, so it is picked and the missing equipment is said.
        if (tagged.ok) exercise = tagged.value;
        else toast.show({ tone: 'info', text: tExerciseCatalog('picker.catalog.equipmentFailed') });
      }
      setPicking(null);
      onCreated(exercise);
    };

    const answered = ctx.online && text.length >= 2 && found.text === text;
    const shown = (answered ? found.rows : []).filter((entry) => !findSameName(entry.name, exercises));
    const retry = () => {
      setFound({ text: '', rows: [], failed: false });
      setAttempt((n) => n + 1);
    };
    return (
      <>
        {/* Always in the page, so the count of a later answer is announced. */}
        <p className="visually-hidden" role="status">
          {answered && !found.failed ? catalogCountText(shown.length) : null}
        </p>
        {answered && found.failed ? <ReadError text={t('error.generic')} onRetry={retry} /> : null}
        {shown.length > 0 ? (
          <section aria-label={tExerciseCatalog('picker.catalog.title')}>
            <h3>{tExerciseCatalog('picker.catalog.title')}</h3>
            <ul className="strength__list">
              {shown.map((entry) => (
                <li key={entry.id}>
                  <Button
                    variant="secondary"
                    busy={picking === entry.id}
                    locked={picking !== null && picking !== entry.id}
                    onPress={() => void pick(entry)}
                  >
                    {[entry.name, ...muscleWords(entry.muscles ?? []), ...equipmentWords(entry.equipment)].join(' · ')}
                  </Button>
                  <span id={['catalog', entry.id].join('-')} className="visually-hidden">
                    {entry.name}
                  </span>
                  <button
                    type="button"
                    className="btn btn--text"
                    aria-describedby={['catalog', entry.id].join('-')}
                    onClick={() => setAbout(entry)}
                  >
                    <span className="btn__label">{tExerciseCatalog('detail.open')}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p>{tExerciseCatalog('picker.catalog.attribution')}</p>
          </section>
        ) : null}
        <Problem text={error} />
        {about ? <CatalogDetailDialog id={about.id} name={about.name} onClose={() => setAbout(null)} /> : null}
      </>
    );
  };
}
