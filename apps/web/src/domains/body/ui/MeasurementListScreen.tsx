// The measurements of the signed-in account, grouped by kind (Task 357, F-140). Owner-only; no chart, no advice. A
// delete offers Undo; the list changes only after the database confirms.
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { tBody } from '@reps/i18n/body';
import { groupByKind, kindKey, measurementErrorKey, type Measurement } from '@reps/domain-body/model';
import type { BodyData } from '@reps/domain-body/data';
import type { AccountId } from '@reps/shared/ids';
import {
  Button,
  EmptyState,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  useToast,
} from '../../../ui-kit/index.ts';
import { nameParts } from './shared.ts';
import './body.css';

export interface MeasurementListScreenProps {
  data: BodyData;
  accountId: AccountId;
  addHref: string;
  editHref(id: string): string;
}

export function MeasurementListScreen({
  data,
  accountId,
  addHref,
  editHref,
}: MeasurementListScreenProps): ReactElement {
  const toast = useToast();
  const [entries, setEntries] = useState<Measurement[] | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  // Rows with a delete or undo on its way: a second tap would report a false conflict.
  const writing = useRef(new Set<string>());
  const reload = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    let live = true;
    void data.listMeasurements({ accountId }).then((result) => {
      if (!live) return;
      if (result.ok) {
        setEntries(result.value);
        setFailed(null);
      } else setFailed({ error: result.error });
    });
    return () => {
      live = false;
    };
  }, [data, accountId, attempt]);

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
      <a className="btn btn--primary" href={addHref}>
        <span className="btn__label">{tBody('body.measure.add')}</span>
      </a>
      {message ? (
        <p role="alert" className="field__error">
          {message}
        </p>
      ) : null}
      {entries === null && !failed ? <LoadingState rows={3} /> : null}
      {failed ? (
        <ReadError
          text={readFailureText(failed.error)}
          onRetry={() => {
            setFailed(null);
            reload();
          }}
        />
      ) : null}
      {entries && entries.length === 0 ? <EmptyState text={tBody('body.measure.empty')} /> : null}
      {groupByKind(entries ?? []).map((group) => {
        const headingId = `body-${group.kind}`;
        return (
          <section key={group.kind} aria-labelledby={headingId}>
            <h2 id={headingId}>{tBody(kindKey(group.kind))}</h2>
            <ul className="body-measure__list">
              {group.entries.map((m) => (
                <li key={m.id} className="body-measure__item">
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
          </section>
        );
      })}
    </div>
  );
}
