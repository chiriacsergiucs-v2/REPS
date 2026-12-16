// CMP-024 ConflictPanel: after a stale revision, the current value and the person's change side by side (stacked at
// 390 px) with "Aplică din nou modificarea mea" / "Renunță la modificarea mea" (BR-020).
import type { ReactElement, ReactNode } from 'react';
import { t } from '../platform/i18n/index.ts';

export interface ConflictPanelProps {
  current: ReactNode;
  mine: ReactNode;
  onReapply: () => void;
  onDrop: () => void;
}

export function ConflictPanel({ current, mine, onReapply, onDrop }: ConflictPanelProps): ReactElement {
  return (
    <section className="conflict" role="alert">
      <p className="conflict__title">{t('conflict.title')}</p>
      <div className="conflict__panes">
        <div className="conflict__pane">
          <h3>{t('conflict.current')}</h3>
          {current}
        </div>
        <div className="conflict__pane">
          <h3>{t('conflict.mine')}</h3>
          {mine}
        </div>
      </div>
      <div className="conflict__actions">
        <button type="button" className="btn btn--primary" onClick={onReapply}>
          <span className="btn__label">{t('conflict.reapply')}</span>
        </button>
        <button type="button" className="btn btn--secondary" onClick={onDrop}>
          <span className="btn__label">{t('conflict.drop')}</span>
        </button>
      </div>
    </section>
  );
}
