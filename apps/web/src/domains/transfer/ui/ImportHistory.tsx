// SCR-050 "Importuri anterioare": the account's past imports, each with its undo (UndoImport). Read online only.
import { useEffect, useState, type ReactElement } from 'react';
import { formatCivilDate, t } from '@reps/i18n';
import { civilDateAt } from '@reps/shared/time';
import type { ImportHistory, PastImport } from '@reps/domain-transfer';
import { Button, Icon, LoadingState, ReadError } from '../../../ui-kit/index.ts';
import { pluralText, type TransferContext } from './shared.tsx';
import { UndoImport } from './UndoImport.tsx';

const SHOWN = 10;

export function ImportHistorySection({
  ctx,
  history,
}: {
  ctx: TransferContext;
  history: ImportHistory;
}): ReactElement | null {
  const [imports, setImports] = useState<PastImport[] | 'loading' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [limit, setLimit] = useState(SHOWN);
  useEffect(() => {
    if (!ctx.online) return;
    let live = true;
    void history.listImports().then((read) => live && setImports(read.ok ? read.value : 'failed'));
    return () => {
      live = false;
    };
  }, [history, ctx.online, attempt]);
  if (Array.isArray(imports) && imports.length === 0) return null;
  if (!ctx.online && !Array.isArray(imports)) return null;

  return (
    <section className="card import__past" aria-labelledby="import-past-title">
      <h2 id="import-past-title" className="card__title">
        {t('import.past.title')}
      </h2>
      {imports === 'loading' ? <LoadingState rows={1} /> : null}
      {imports === 'failed' ? (
        <ReadError
          text={t('error.generic')}
          onRetry={() => {
            setImports('loading');
            setAttempt((n) => n + 1);
          }}
        />
      ) : null}
      {Array.isArray(imports) ? (
        <>
          <ul className="import__past-list">
            {imports.slice(0, limit).map((past) => {
              const label = t('import.undo.session', {
                date: formatCivilDate(civilDateAt(past.confirmedAt, ctx.zone), 'short'),
                sets: pluralText(t('import.undo.sets', { count: String(past.setCount) }), past.setCount),
              });
              return (
                <li key={past.batchId}>
                  <span className="import__badge import__badge--fresh">
                    <Icon name="history" />
                  </span>
                  <span className="import__past-label">{label}</span>
                  <UndoImport
                    ctx={ctx}
                    undo={history}
                    batchId={past.batchId}
                    sessionIds={past.sessionIds}
                    item={label}
                  />
                </li>
              );
            })}
          </ul>
          {imports.length > limit ? (
            <Button variant="secondary" onPress={() => setLimit((n) => n + SHOWN)}>
              {t('import.showMore', { shown: String(limit), total: String(imports.length) })}
            </Button>
          ) : null}
        </>
      ) : null}
    </section>
  );
}
