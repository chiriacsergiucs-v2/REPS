// WS-24 (ADR-023): "Aprobă și creează WP" on a plan task page. Shown only with the Workspace backend configured; it
// sends the signed-in owner's approval text to the workspace-approve function and shows the recorded outcome. A retry
// after a refused, unanswered or unconfirmed start reuses the same operation id and text, so it never opens a second
// pull request. A started request whose run failed without a pull request is released by the owner, then retried.
import { useCallback, useEffect, useId, useState, type ReactElement } from 'react';
import { useApp } from '../ctx.tsx';
import { planningConfigured, usePlanning } from '../planning.tsx';
import {
  defaultApproval,
  latestFor,
  pullRequestSearch,
  validApproval,
  wpRequestCopy,
  wpRequestGateway,
  type WpIssue,
  type WpRequest,
} from '../wpRequest.ts';

const SHA = /^[0-9a-f]{40}$/;

export function WpRequestPanel({ taskKey, title }: { taskKey: string; title: string }): ReactElement | null {
  const { lang } = useApp();
  const labels = wpRequestCopy[lang];
  const planning = usePlanning();
  const fieldId = useId();
  const [text, setText] = useState(() => defaultApproval(taskKey, title));
  const [operationId, setOperationId] = useState(() => crypto.randomUUID());
  const [latest, setLatest] = useState<WpRequest>();
  const [issue, setIssue] = useState<WpIssue>();
  const [sending, setSending] = useState(false);
  const signedIn = planning !== null && planning.state.phase !== 'signed-out';
  const client = planning?.client;

  const refresh = useCallback(async () => {
    if (!client) return;
    try {
      setLatest(latestFor(await wpRequestGateway(client).list(), taskKey));
    } catch {
      setIssue('unavailable');
    }
  }, [client, taskKey]);

  useEffect(() => {
    if (!signedIn || !client) return;
    let active = true;
    wpRequestGateway(client)
      .list()
      .then(
        (requests) => {
          if (active) setLatest(latestFor(requests, taskKey));
        },
        () => {
          if (active) setIssue('unavailable');
        },
      );
    return () => {
      active = false;
    };
  }, [signedIn, client, taskKey]);

  if (!planningConfigured) return null;
  const heading = <h2>{labels.title}</h2>;
  if (!planning || !signedIn) {
    return (
      <section className="panel sec" aria-label={labels.title}>
        {heading}
        <p className="muted">{labels.signIn}</p>
      </section>
    );
  }
  const source = planning.source.revision;
  // A failed, unanswered or unconfirmed request is retried as it was sent: same operation id, same text. The workflow
  // opens at most one pull request per operation id, so a retry of a request that did start is a no-op.
  const retrying = latest && latest.status !== 'dispatched' ? latest : undefined;
  const live = latest && !retrying ? latest : undefined;
  const sendText = retrying ? retrying.approvalText : text;
  const sendId = retrying ? retrying.operationId : operationId;

  async function send() {
    if (!client || !validApproval(sendText) || !SHA.test(source)) return;
    setSending(true);
    setIssue(undefined);
    const answer = await wpRequestGateway(client).send({
      operationId: sendId,
      taskKey,
      approvalText: sendText,
      sourceSha: source,
    });
    setSending(false);
    if (answer.ok) setLatest(answer.value);
    else {
      setIssue(answer.issue);
      if (answer.value) setLatest(answer.value);
      // A request the database refused was not stored: the next attempt is a new operation.
      if (!answer.value) setOperationId(crypto.randomUUID());
      if (answer.issue === 'already_requested') void refresh();
    }
  }

  async function release() {
    if (!client || !live) return;
    setSending(true);
    setIssue(undefined);
    try {
      setLatest(await wpRequestGateway(client).release(live.operationId));
    } catch (error) {
      setIssue(error instanceof Error && error.message === 'denied' ? 'denied' : 'unavailable');
    }
    setSending(false);
  }

  const status = latest ? labels[latest.status] : null;
  return (
    <section className="panel sec" aria-label={labels.title}>
      {heading}
      <p className="muted">{labels.lead}</p>
      {live ? null : (
        <div className="story" style={{ gap: 8 }}>
          <label htmlFor={fieldId}>{labels.approval}</label>
          <input
            id={fieldId}
            type="text"
            value={sendText}
            maxLength={500}
            readOnly={Boolean(retrying) || sending}
            onChange={(event) => setText(event.target.value)}
            aria-invalid={!validApproval(sendText)}
          />
          {validApproval(sendText) ? null : <p role="alert">{labels.invalid}</p>}
          {SHA.test(source) ? null : <p role="alert">{labels.noSource}</p>}
          <div>
            <button
              type="button"
              className="btn"
              disabled={sending || !validApproval(sendText) || !SHA.test(source)}
              onClick={() => void send()}
            >
              {sending ? labels.sending : retrying ? labels.retry : labels.send}
            </button>
          </div>
        </div>
      )}
      {live?.status === 'dispatched' ? (
        <div>
          <button type="button" className="btn" disabled={sending} onClick={() => void release()}>
            {labels.release}
          </button>
        </div>
      ) : null}
      <div role="status" aria-live="polite">
        {status ? <p>{status}</p> : null}
        {issue && issue !== latest?.status ? <p>{labels[issue]}</p> : null}
        {latest && latest.status !== 'dispatch_failed' ? (
          <p>
            <a href={pullRequestSearch(latest.taskKey, latest.operationId)} target="_blank" rel="noreferrer">
              {labels.openPr}
            </a>
          </p>
        ) : null}
      </div>
    </section>
  );
}
