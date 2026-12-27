// The shared exercise catalog in the exercise picker (Task 932; F-007): the matches of the typed text, each with its
// equipment. Picking one creates the own exercise by name (C-ST-02) and, where F-052 passes `tags`, saves its equipment
// (C-ST-47). A name the person already has is not listed: the own list above offers it.
import { useEffect, useState, type ComponentType, type ReactElement } from 'react';
import { equipmentWords, muscleWords, tExerciseCatalog } from '@reps/i18n/w2strength';
import {
  searchExerciseCatalog,
  type CatalogExercise,
  type EquipmentTagServer,
  type Exercise,
} from '@reps/domain-strength';
import { findSameName } from '@reps/domain-strength/model';
import { useToast } from '../../../ui-kit/index.ts';
import { commandText, Problem, sendOnce, type StrengthContext } from './shared.tsx';

export type CatalogProps = {
  ctx: StrengthContext;
  query: string;
  exercises: ReadonlyArray<Exercise>;
  onCreated: (exercise: Exercise) => void;
};

/** The catalog list bound to its equipment command; `tags` is left out while F-052 is off. */
export function catalogParts(tags?: EquipmentTagServer): ComponentType<CatalogProps> {
  return function Catalog({ ctx, query, exercises, onCreated }: CatalogProps): ReactElement | null {
    // The rows with the text they answer, so rows of an earlier text are never shown.
    const [found, setFound] = useState<{ text: string; rows: CatalogExercise[] }>({ text: '', rows: [] });
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const toast = useToast();
    const text = query.trim();

    useEffect(() => {
      let live = true;
      if (text.length < 2 || !ctx.online) return;
      // A short pause so a typed word is one read.
      const timer = setTimeout(() => {
        void searchExerciseCatalog(text).then((result) => {
          if (live) setFound({ text, rows: result.ok ? result.value : [] });
        });
      }, 300);
      return () => {
        live = false;
        clearTimeout(timer);
      };
    }, [text, ctx.online]);

    const pick = async (entry: CatalogExercise): Promise<void> => {
      if (busy) return;
      setBusy(true);
      setError(null);
      const created = await sendOnce(ctx.accountId, 'createExercise', entry.name, (o) =>
        ctx.data.createExercise(entry.name, o),
      );
      if (!created.ok) {
        setBusy(false);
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
        else toast.show({ tone: 'ok', text: tExerciseCatalog('picker.catalog.equipmentFailed') });
      }
      setBusy(false);
      onCreated(exercise);
    };

    const shown = (ctx.online && found.text === text ? found.rows : []).filter(
      (entry) => !findSameName(entry.name, exercises),
    );
    if (shown.length === 0) return <Problem text={error} />;
    return (
      <section aria-label={tExerciseCatalog('picker.catalog.title')}>
        <h3>{tExerciseCatalog('picker.catalog.title')}</h3>
        <ul className="strength__list">
          {shown.map((entry) => (
            <li key={entry.id}>
              <button type="button" className="btn btn--secondary" disabled={busy} onClick={() => void pick(entry)}>
                <span className="btn__label">
                  {[entry.name, ...muscleWords(entry.muscles ?? []), ...equipmentWords(entry.equipment)].join(' · ')}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p>{tExerciseCatalog('picker.catalog.attribution')}</p>
        <Problem text={error} />
      </section>
    );
  };
}
