// Activity import (Task 276, F-126, PF-036): file, preview, duplicates, result in one route. The FIT file is read and
// decoded on this device (Task 275); it is never uploaded or stored: only the records the person confirms are sent, with
// C-TR-13 `transfer_import_activities` (online-first, one operation id per import so a retry imports once, BR-019).
// A repeated import adds nothing: records already held are marked in the preview and left out of the batch, and the
// server skips any repeated source reference as well. The CSV wizard is untouched (Task 276 AC 3). Text through t().
import { useId, useRef, useState, type ChangeEvent, type ReactElement } from 'react';
import { newOperationId } from '@reps/backend';
import { t } from '@reps/i18n';
import {
  newActivities,
  fitActivitiesFrom,
  previewActivities,
  type ActivityImportSummary,
  type ActivityPreviewRow,
  type FitActivity,
  type FitError,
} from '@reps/domain-transfer/model';
import type { OperationId } from '@reps/shared/ids';
import { Button, LoadingState, useDocumentTitle, useFocusWhenLost } from '../../../ui-kit/index.ts';
import type { ActivityContext } from './activity-context.ts';
import { ActivityPreviewTable } from './ActivityPreviewScreen.tsx';
import { readFileBytes } from './shared.tsx';
import './transfer.css';

type Phase =
  | { step: 'pick'; problem: null | FitError | 'held' }
  | { step: 'reading' }
  | { step: 'preview'; rows: ActivityPreviewRow[]; rejected: null | 'rejected' | 'consent' }
  | { step: 'sending'; records: FitActivity[]; operationId: OperationId }
  | { step: 'unconfirmed'; records: FitActivity[]; operationId: OperationId }
  | { step: 'done'; summary: ActivityImportSummary };

const FIELD_KEY = {
  startedAt: 'activitySource.field.startedAt',
  durationSeconds: 'activitySource.field.durationSeconds',
  distanceM: 'activitySource.field.distanceM',
  energyKcal: 'activitySource.field.energyKcal',
} as const;

function problemText(problem: FitError | 'held'): string {
  if (problem === 'held') return t('activitySource.import.loadFailed');
  if (problem.kind === 'fit_no_activity') return t('activitySource.import.noActivity');
  if (problem.kind === 'fit_invalid_value') {
    return t('activitySource.import.invalidValue', { field: t(FIELD_KEY[problem.field]) });
  }
  return t('activitySource.import.unreadable');
}

export function ActivityFileScreen({ ctx }: { ctx: ActivityContext }): ReactElement {
  const inputId = useId();
  const [phase, setPhase] = useState<Phase>({ step: 'pick', problem: null });
  // The input is remounted on "Alt fișier" so the same file can be chosen again.
  const [inputKey, setInputKey] = useState(0);
  useDocumentTitle(t('activitySource.import.title'));
  const current = useRef(0);
  // A step can remove the pressed button: the result heading, the file input or the status line takes the focus.
  const input = useRef<HTMLInputElement>(null);
  const result = useRef<HTMLHeadingElement>(null);
  const status = useRef<HTMLDivElement>(null);
  useFocusWhenLost(phase.step, () =>
    phase.step === 'done' ? result.current : phase.step === 'pick' ? input.current : status.current,
  );

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0];
    if (!chosen) return;
    const ticket = ++current.current;
    setPhase({ step: 'reading' });
    let parsed;
    try {
      const decoded = await ctx.decodeFit(await readFileBytes(chosen));
      parsed = decoded.ok ? fitActivitiesFrom(decoded.value) : decoded;
    } catch {
      // The browser could not read the file (removed, no permission): the same answer as a file that does not decode.
      if (ticket === current.current) setPhase({ step: 'pick', problem: { kind: 'fit_unreadable' } });
      return;
    }
    if (ticket !== current.current) return;
    if (!parsed.ok) return setPhase({ step: 'pick', problem: parsed.error });
    const held = await ctx.data.listActivities();
    if (ticket !== current.current) return;
    // Without the held list the duplicates cannot be marked: nothing is shown as new on a guess.
    if (!held.ok) {
      setInputKey((k) => k + 1); // a new input: choosing the same file again tries again
      return setPhase({ step: 'pick', problem: 'held' });
    }
    setPhase({ step: 'preview', rows: previewActivities(parsed.value, held.value), rejected: null });
  };

  const send = async (records: FitActivity[], operationId: OperationId) => {
    setPhase({ step: 'sending', records, operationId });
    const answer = await ctx.data.importActivities(records, { operationId, accountId: ctx.accountId });
    if (answer.ok) return setPhase({ step: 'done', summary: answer.value });
    switch (answer.error.kind) {
      case 'offline':
      case 'unconfirmed':
      case 'unauthenticated':
        // The outcome is unknown: the same id and records are kept for "Încearcă din nou" (BR-019).
        return setPhase({ step: 'unconfirmed', records, operationId });
      default: {
        // A definitive refusal (or not recorded on the device): nothing was stored; back to the preview.
        const rows = previewActivities(records, []);
        return setPhase({
          step: 'preview',
          rows,
          rejected: answer.error.kind === 'consent_required' ? 'consent' : 'rejected',
        });
      }
    }
  };

  const again = () => {
    current.current += 1;
    setInputKey((k) => k + 1);
    setPhase({ step: 'pick', problem: null });
  };

  const busy = phase.step === 'sending';
  const fresh = phase.step === 'preview' ? newActivities(phase.rows) : [];
  const blocked =
    phase.step !== 'preview'
      ? undefined
      : !ctx.online
        ? t('activitySource.import.needsOnline')
        : fresh.length === 0
          ? t('activitySource.import.nothingNew')
          : undefined;

  return (
    <section className="import">
      <h1 tabIndex={-1} className="screen__title">
        {t('activitySource.import.title')}
      </h1>
      {phase.step === 'done' ? (
        <>
          <h2 ref={result} tabIndex={-1}>
            {t('activitySource.result.title')}
          </h2>
          <p role="status">{t('activitySource.result.imported', { n: String(phase.summary.importedCount) })}</p>
          <ul className="import__summary">
            <li>{t('activitySource.result.duplicates', { n: String(phase.summary.duplicateCount) })}</li>
          </ul>
          <div className="import__actions">
            <a className="btn btn--primary" href={ctx.nav.href(ctx.nav.list)}>
              <span className="btn__label">{t('activitySource.result.see')}</span>
            </a>
            <Button variant="text" onPress={again}>
              {t('activitySource.import.another')}
            </Button>
          </div>
        </>
      ) : (
        <>
          <div className="import__file">
            <label htmlFor={inputId} className="field__label">
              {t('activitySource.import.chooseFile')}
            </label>
            <input
              key={inputKey}
              ref={input}
              id={inputId}
              className="import__file-input"
              type="file"
              accept=".fit,application/octet-stream"
              disabled={busy || phase.step === 'unconfirmed'}
              onChange={(event) => void choose(event)}
            />
          </div>
          <p>{t('activitySource.import.localNote')}</p>
          {phase.step === 'reading' ? <LoadingState rows={1} label={t('activitySource.import.reading')} /> : null}
          {phase.step === 'pick' && phase.problem ? <p role="alert">{problemText(phase.problem)}</p> : null}
          {phase.step === 'preview' ? (
            <>
              {phase.rejected ? (
                <p role="alert">
                  {t(phase.rejected === 'consent' ? 'consent.required' : 'activitySource.import.rejected')}
                </p>
              ) : null}
              <ActivityPreviewTable rows={phase.rows} />
              <div className="import__actions">
                <Button
                  variant="primary"
                  onPress={() => void send(fresh, newOperationId())}
                  {...(blocked === undefined ? {} : { blockedReason: blocked })}
                >
                  {t('activitySource.import.confirm')}
                </Button>
                <Button variant="text" onPress={again}>
                  {t('activitySource.import.another')}
                </Button>
              </div>
            </>
          ) : null}
          <div ref={status} role="status" tabIndex={-1}>
            {phase.step === 'preview' ? (
              <p className="visually-hidden">
                {[
                  t('activitySource.preview.newCount', { n: String(fresh.length) }),
                  t('activitySource.preview.duplicateCount', { n: String(phase.rows.length - fresh.length) }),
                ].join('. ')}
              </p>
            ) : null}
            {phase.step === 'sending' ? <p>{t('activitySource.import.sending')}</p> : null}
            {phase.step === 'unconfirmed' ? <p>{t('activitySource.import.unconfirmed')}</p> : null}
          </div>
          {phase.step === 'unconfirmed' ? (
            <Button variant="primary" onPress={() => void send(phase.records, phase.operationId)}>
              {t('action.retry')}
            </Button>
          ) : null}
        </>
      )}
    </section>
  );
}
