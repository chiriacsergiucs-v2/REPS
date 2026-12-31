// F-050 perceived effort (Task 243, PF-118): the control on a set row of the active workout and its read-only marker in
// history, RPE 1 to 10 (Question 114). The row says whether the set is rated; an unrated set is never shown as 0. An empty field clears the rating; other input shows
// its typed problem and stores nothing (ADR-012). Mounted by src/app only in a build that enables F-050
// (screens-strength.tsx), so this module is absent from a build without it (T-201).
import { useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tRunD } from '@reps/i18n/run-d';
import { validateEffort, type DraftSet, type EffortProblem } from '@reps/domain-strength/model';
import { Button, Dialog, NumberField, useFocusRefusal } from '../../../ui-kit/index.ts';

export interface EffortParts {
  /** The rating of a confirmed set, read-only (workout history). */
  Marker: (props: { set: { effort?: number } }) => ReactElement;
  Control: (props: {
    set: DraftSet;
    /** The set's name for a screen reader, as the other row actions use it. */
    item: string;
    frozen: boolean;
    /** Stores the rating (null clears it); answers false when the draft was not written. */
    onSave: (effort: number | null) => Promise<boolean>;
  }) => ReactElement;
}

const problemText = (problem: EffortProblem): string =>
  problem.code === 'out_of_range'
    ? tRunD('strength.effort.outOfRange')
    : problem.code === 'not_integer'
      ? tRunD('strength.effort.notInteger')
      : t('form.number');

const stateText = ({ effort }: { effort?: number }): string =>
  effort === undefined ? tRunD('strength.effort.unrated') : tRunD('strength.effort.rated', { value: String(effort) });

export const effortParts: EffortParts = {
  Marker: ({ set }) => <span>{stateText(set)}</span>,
  Control({ set, item, frozen, onSave }) {
    const [open, setOpen] = useState(false);
    const [text, setText] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [box, refused] = useFocusRefusal<HTMLDivElement>();
    const refuse = (message: string) => {
      setError(message);
      refused();
    };
    const state = stateText(set);
    if (frozen) return <span>{state}</span>;
    const save = async () => {
      const valid = validateEffort(text);
      if (!valid.ok) return refuse(problemText(valid.error));
      if (await onSave(valid.value)) setOpen(false);
      else refuse(t('active.storageFailed'));
    };
    return (
      <>
        <Button
          variant="text"
          accessibleName={t('a11y.itemAction', { action: state, item })}
          onPress={() => {
            setText(set.effort === undefined ? '' : String(set.effort));
            setError(null);
            setOpen(true);
          }}
        >
          {state}
        </Button>
        {open ? (
          <Dialog
            title={tRunD('strength.effort.title')}
            open
            onClose={() => setOpen(false)}
            footer={
              <Button variant="primary" onPress={() => void save()}>
                {t('action.save')}
              </Button>
            }
          >
            <div ref={box} style={{ display: 'contents' }}>
              <NumberField
                label={tRunD('strength.effort.field')}
                value={text}
                integer
                hint={tRunD('strength.effort.hint')}
                onChange={setText}
                {...(error ? { error } : {})}
              />
            </div>
          </Dialog>
        ) : null}
      </>
    );
  },
};
