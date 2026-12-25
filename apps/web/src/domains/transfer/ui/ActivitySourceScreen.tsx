// Imported activities and the preferred source (Task 277, F-126, PF-036; T-196). The person picks which source to trust;
// the choice is stored (transfer_activity_source_preferences, C-TR-13 family) and persists across reloads. The list
// shows the preferred source's activities first, then the others newest first. Nothing is merged or hidden (Task 277
// Out), no trainer sharing. The repo names no activity-kind list, so the preference is kept for one kind that covers
// all imported activities (ACTIVITY_KIND_ALL) until the owner answers the kind question. Text through t() (QG-07).
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { t, formatDuration, formatKcal, formatMetres, formatStart } from '@reps/i18n';
import {
  ACTIVITY_KIND_ALL,
  activitySources,
  orderActivities,
  type ActivitySourcePreference,
  type StoredActivity,
} from '@reps/domain-transfer/model';
import { Button, ChoiceGroup, EmptyState, LoadingState, readFailureText, useDocumentTitle } from '../../../ui-kit/index.ts';
import type { ActivityContext } from './activity-context.ts';
import { formatSource } from './activity-format.ts';
import './transfer.css';

type Loaded =
  | { status: 'loading' }
  | { status: 'failed'; error: { kind: string } }
  | { status: 'ready'; activities: StoredActivity[]; preferred: string | null };

export function ActivitySourceScreen({ ctx }: { ctx: ActivityContext }): ReactElement {
  const [loaded, setLoaded] = useState<Loaded>({ status: 'loading' });
  const [save, setSave] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [attempt, setAttempt] = useState(0);
  useDocumentTitle(t('activitySource.list.title'));

  useEffect(() => {
    let live = true;
    void Promise.all([ctx.data.listActivities(), ctx.data.listPreferences()]).then(([activities, prefs]) => {
      if (!live) return;
      if (!activities.ok) return setLoaded({ status: 'failed', error: activities.error });
      if (!prefs.ok) return setLoaded({ status: 'failed', error: prefs.error });
      const mine = prefs.value.find((p: ActivitySourcePreference) => p.activityKind === ACTIVITY_KIND_ALL);
      setLoaded({ status: 'ready', activities: activities.value, preferred: mine?.preferredSource ?? null });
    });
    return () => {
      live = false;
    };
  }, [ctx.data, attempt]);

  const ready = loaded.status === 'ready' ? loaded : null;
  const ordered = useMemo(() => (ready ? orderActivities(ready.activities, ready.preferred) : []), [ready]);
  const sources = useMemo(() => (ready ? activitySources(ready.activities) : []), [ready]);

  const choose = async (source: string) => {
    if (!ready) return;
    setSave('saving');
    const input = { activityKind: ACTIVITY_KIND_ALL, preferredSource: source };
    // One id per intended choice, kept while the answer is unknown (BR-019, ADR-010).
    const key = pendingKey(ctx.accountId, 'transfer_set_activity_source_preference', ACTIVITY_KIND_ALL);
    const answer = await runWithPending(key, input, (operationId) =>
      ctx.data.setPreference(input, { operationId, accountId: ctx.accountId }),
    );
    if (!answer.ok) return setSave('failed');
    setLoaded({ ...ready, preferred: answer.value.preferredSource });
    setSave('saved');
  };

  return (
    <section className="import">
      <h1 tabIndex={-1} className="screen__title">
        {t('activitySource.list.title')}
      </h1>
      {loaded.status === 'loading' ? <LoadingState rows={3} /> : null}
      {loaded.status === 'failed' ? (
        <div>
          <p role="alert">{readFailureText(loaded.error, t('activitySource.list.loadFailed'))}</p>
          <Button
            variant="secondary"
            onPress={() => {
              setLoaded({ status: 'loading' });
              setAttempt((n) => n + 1);
            }}
          >
            {t('action.retry')}
          </Button>
        </div>
      ) : null}
      {ready ? (
        ready.activities.length === 0 ? (
          <EmptyState
            text={t('activitySource.list.empty')}
            action={
              <a className="btn btn--primary" href={ctx.nav.href(ctx.nav.importFile)}>
                <span className="btn__label">{t('activitySource.list.import')}</span>
              </a>
            }
          />
        ) : (
          <>
            <h2>{t('activitySource.source.title')}</h2>
            <p>{t('activitySource.source.intro')}</p>
            <ChoiceGroup<string>
              legend={t('activitySource.source.legend')}
              appearance="radios"
              value={ready.preferred}
              disabled={save === 'saving'}
              options={sources.map((s) => ({ value: s, label: formatSource(s) }))}
              onChange={(source) => {
                if (ctx.online) void choose(source);
              }}
            />
            <div role="status">
              {save === 'saved' ? <p>{t('activitySource.source.saved')}</p> : null}
              {!ctx.online && save !== 'saving' ? <p>{t('activitySource.source.needsOnline')}</p> : null}
            </div>
            {save === 'failed' ? <p role="alert">{t('activitySource.source.failed')}</p> : null}
            <div className="import__scroll" role="region" aria-label={t('activitySource.list.caption')} tabIndex={0}>
              <table className="import__table">
                <caption>{t('activitySource.list.caption')}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t('activitySource.col.started')}</th>
                    <th scope="col">{t('activitySource.col.source')}</th>
                    <th scope="col">{t('activitySource.col.duration')}</th>
                    <th scope="col">{t('activitySource.col.distance')}</th>
                    <th scope="col">{t('activitySource.col.energy')}</th>
                  </tr>
                </thead>
                <tbody>
                  {ordered.map((a) => (
                    <tr key={a.id}>
                      <td>{formatStart(a.startedAt)}</td>
                      <td>{formatSource(a.source)}</td>
                      <td>{formatDuration(a.durationSeconds)}</td>
                      <td>{formatMetres(a.distanceM)}</td>
                      <td>{formatKcal(a.energyKcal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <a className="link" href={ctx.nav.href(ctx.nav.importFile)}>
              {t('activitySource.list.import')}
            </a>
          </>
        )
      ) : null}
    </section>
  );
}
