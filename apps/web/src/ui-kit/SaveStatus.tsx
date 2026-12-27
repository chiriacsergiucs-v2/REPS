// CMP-023 SaveStatus: the shared save-status vocabulary (screens.md › Save-status vocabulary).
import { useRef, type ReactElement } from 'react';
import { t, type MessageKey } from '@reps/i18n';
import { Icon } from './Icon.tsx';
import { useFocusWhenLost } from './useFocusWhenLost.ts';

export type SaveState =
  | { kind: 'idle' }
  | { kind: 'saving' }
  | { kind: 'savedOnDevice' }
  | { kind: 'unconfirmed'; retry: () => void }
  | { kind: 'conflict' }
  | { kind: 'error'; messageKey: MessageKey };

export function SaveStatus({ state }: { state: SaveState }): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  // Retry leaves the page once the state moves on, so the status takes its focus. Only on leaving `unconfirmed`:
  // a row removed by the same save moves focus by its own rule.
  const unconfirmed = state.kind === 'unconfirmed';
  useFocusWhenLost(unconfirmed, () => (unconfirmed ? null : box.current));
  return (
    <div ref={box} className="save-status" role="status" tabIndex={-1}>
      {state.kind === 'saving' ? (
        <span className="save-status__text" aria-busy="true">
          <span className="spinner" aria-hidden="true" />
          {t('state.saving')}
        </span>
      ) : null}
      {state.kind === 'savedOnDevice' ? (
        <span className="save-status__text save-status__text--ok">
          <Icon name="check" />
          {t('state.savedOnDevice')}
        </span>
      ) : null}
      {state.kind === 'unconfirmed' ? (
        <>
          <span className="save-status__text save-status__text--warn">
            <Icon name="alert" />
            {t('state.unconfirmed')}
          </span>
          <button type="button" className="btn btn--secondary" onClick={state.retry}>
            <span className="btn__label">{t('action.retry')}</span>
          </button>
        </>
      ) : null}
      {state.kind === 'error' ? (
        <span className="save-status__text save-status__text--error">
          <Icon name="alert" />
          {t(state.messageKey)}
        </span>
      ) : null}
    </div>
  );
}
