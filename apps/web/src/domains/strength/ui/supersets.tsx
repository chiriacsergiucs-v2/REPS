// F-046 superset grouping (Task 237, PF-116): the controls of the active workout and the grouped block of the session
// view. Mounted by src/app only in a build that enables F-046 (screens-strength.tsx), so this module is absent from a
// build without it (T-201). Grouping never changes a set's values or order (C-ST-36, C-ST-41).
import { useId, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import {
  exerciseOrder,
  groupExercises,
  groupOfExercise,
  supersetGroups,
  ungroupExercise,
} from '@reps/domain-strength/model';
import { StatusTag } from '../../../ui-kit/index.ts';
import { newId, setSummary, type SupersetParts } from './shared.tsx';
import './strength.css';

export const supersetParts: SupersetParts = {
  menuItems({ draft, exerciseId, persist }) {
    const mine = groupOfExercise(draft, exerciseId);
    const items = exerciseOrder(draft)
      .filter(
        (e) => e.exerciseId !== exerciseId && (mine === undefined || groupOfExercise(draft, e.exerciseId) !== mine),
      )
      .map((e) => ({
        label: t('strength.superset.groupWith', { exercise: e.exerciseName }),
        onSelect: () => void persist((latest) => groupExercises(latest, exerciseId, e.exerciseId, newId())),
      }));
    // An exercise that already shares a group with another one can be taken out of it; a lone one has nothing to leave.
    if (mine !== undefined)
      items.push({
        label: t('strength.superset.ungroup'),
        onSelect: () => void persist((latest) => ungroupExercise(latest, exerciseId)),
      });
    return items;
  },
  groupOf: groupOfExercise,
  Cue({ draft, exerciseId }) {
    const group = supersetGroups(draft).find((g) => g.exerciseIds.includes(exerciseId as Uuid));
    if (!group) return null;
    const partners = exerciseOrder(draft)
      .filter((e) => e.exerciseId !== exerciseId && group.exerciseIds.includes(e.exerciseId))
      .map((e) => e.exerciseName);
    return (
      <p className="strength__superset">
        <StatusTag
          tone="info"
          text={
            partners.length > 0
              ? t('strength.superset.with', { exercises: partners.join(', ') })
              : t('strength.superset.label')
          }
        />
      </p>
    );
  },
  Block({ block, renderSet }): ReactElement {
    const headId = useId();
    return (
      <section className="strength__block strength__superset" aria-labelledby={headId}>
        <h2 id={headId}>
          {t('strength.superset.groupTitle', { exercises: block.exercises.map((e) => e.exerciseName).join(' + ') })}
        </h2>
        <ol className="strength__sets">{block.sets.map((s) => renderSet(s, groupedSetText(s)))}</ol>
      </section>
    );
  },
};

/** The text of a set line inside a group: the exercise first, so the alternating sets read as performed. */
const groupedSetText = (set: Parameters<typeof setSummary>[0] & { exerciseName: string }): string =>
  t('strength.superset.set', { exercise: set.exerciseName, summary: setSummary(set) });
