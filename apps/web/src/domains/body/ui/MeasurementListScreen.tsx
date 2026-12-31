// The measurements of the signed-in account, grouped by kind (Task 357, F-141). Owner-only; no chart, no advice. A
// delete offers Undo; the list changes only after the database confirms.
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { t } from '@reps/i18n';
import { tBody } from '@reps/i18n/body';
import { tS1 } from '@reps/i18n/screens-s1';
import { groupByKind, kindKey, measurementErrorKey, type Measurement } from '@reps/domain-body/model';
import type { BodyData } from '@reps/domain-body/data';
import type { AccountId } from '@reps/shared/ids';
import {
  Button,
  EmptyState,
  ListRow,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  useFocusAfterRemoval,
  useLoad,
  useToast,
} from '../../../ui-kit/index.ts';
import { nameParts } from '@reps/app-core/body';
import './body.css';

/** Rows of one kind shown at a time: a daily log grows without end. */
const PAGE = 30;

export interface MeasurementListScreenProps {
  data: BodyData;
  accountId: AccountId;
  addHref: string;
  calculatorHref?: string;
  editHref(id: string): string;
}

export function MeasurementListScreen({
  data,
  accountId,
  addHref,
  calculatorHref,
  editHref,
}: MeasurementListScreenProps): ReactElement {
  const toast = useToast();
  const [load, reload] = useLoad(useCallback(() => data.listMeasurements({ accountId }), [data, accountId]));
  const [message, setMessage] = useState<string | null>(null);
  const watchRemoval = useFocusAfterRemoval();
  const [limits, setLimits] = useState<Record<string, number>>({});
  const entries = load.status === 'ready' ? load.value : null;
  // Rows with a delete or undo on its way: a second tap would report a false conflict.
  const writing = useRef(new Set<string>());

  const setDeleted = async (id: string, baseRevision: number, deleted: boolean, entryId: Measurement['id']) => {
    if (writing.current.has(id)) return null;
    writing.current.add(id);
    setMessage(null);
    const input = { entryId, baseRevision, deleted };
    const done = await runWithPending(
      pendingKey(accountId, 'body_set_measurement_deleted', id, deleted ? 'delete' : 'undo'),
      input,
      (operationId) => data.setMeasurementDeleted(input, { operationId, accountId }),
    );
    writing.current.delete(id);
    if (!done.ok) setMessage(tBody(measurementErrorKey(done.error)));
    reload();
    return done.ok ? done.value : null;
  };

  const remove = async (m: Measurement) => {
    // The row leaves with the pressed button: focus goes to a neighbour, else to the add link.
    watchRemoval(document.querySelector(`[data-row="${m.id}"]`), () => document.getElementById('body-add'));
    const gone = await setDeleted(m.id, m.revision, true, m.id);
    if (!gone) return;
    toast.show({
      tone: 'info',
      text: tBody('body.measure.deleted'),
      action: { label: tBody('body.measure.undo'), onPress: () => void setDeleted(m.id, gone.revision, false, m.id) },
    });
  };

  return (
    <div className="screen body-measure">
      <ScreenTitle>{tBody('body.measure.title')}</ScreenTitle>
      <a id="body-add" className="btn btn--primary" href={addHref}>
        <span className="btn__label">{tBody('body.measure.add')}</span>
      </a>
      {calculatorHref ? <ListRow to={calculatorHref} title={tS1('calc.title')} /> : null}
      {message ? (
        <p role="alert" className="field__error">
          {message}
        </p>
      ) : null}
      {load.status === 'loading' ? <LoadingState rows={3} /> : null}
      {load.status === 'error' ? <ReadError text={readFailureText(load.error)} onRetry={reload} /> : null}
      {entries && entries.length === 0 ? <EmptyState text={tBody('body.measure.empty')} /> : null}
      {groupByKind(entries ?? []).map((group) => {
        const headingId = `body-${group.kind}`;
        const limit = limits[group.kind] ?? PAGE;
        return (
          <section key={group.kind} aria-labelledby={headingId}>
            <h2 id={headingId}>{tBody(kindKey(group.kind))}</h2>
            <ul className="body-measure__list">
              {group.entries.slice(0, limit).map((m) => (
                <li key={m.id} data-row={m.id} className="body-measure__item">
                  <span>{tBody('body.measure.row', nameParts(m))}</span>
                  <span className="body-measure__actions">
                    <a
                      className="link link--standalone"
                      href={editHref(m.id)}
                      aria-label={tBody('body.measure.editName', nameParts(m))}
                    >
                      {tBody('body.measure.editAction')}
                    </a>
                    <Button
                      variant="secondary"
                      accessibleName={tBody('body.measure.deleteName', nameParts(m))}
                      onPress={() => void remove(m)}
                    >
                      {tBody('body.measure.delete')}
                    </Button>
                  </span>
                </li>
              ))}
            </ul>
            {group.entries.length > limit ? (
              <Button
                variant="secondary"
                accessibleName={t('a11y.itemAction', {
                  action: tBody('body.measure.more'),
                  item: tBody(kindKey(group.kind)),
                })}
                onPress={() => setLimits((all) => ({ ...all, [group.kind]: limit + PAGE }))}
              >
                {tBody('body.measure.more')}
              </Button>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
