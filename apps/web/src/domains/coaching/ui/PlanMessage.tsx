// The outcome of the last command: a success is announced politely, a failure at once.
import type { ReactElement } from 'react';
import type { Message } from './plan-run.ts';

export function PlanMessage({ message }: { message: Message | null }): ReactElement {
  return (
    <>
      <p role="status">{message?.tone === 'ok' ? message.text : ''}</p>
      {message?.tone === 'error' ? (
        <p role="alert" className="field__error">
          {message.text}
        </p>
      ) : null}
    </>
  );
}
