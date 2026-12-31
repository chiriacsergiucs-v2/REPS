// The outcome of the last command: a success is announced politely, a failure at once.
import type { ReactElement } from 'react';

export type Message = { tone: 'ok' | 'error'; text: string };

export function CommandMessage({ message }: { message: Message | null }): ReactElement {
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
