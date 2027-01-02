// SCR-055 whole-journal export section (Task 908; ADR-044): one download of everything the caller's journal holds, as a
// JSON file built on the device by formatJournalExport (C-TR-19) over exportJournal (C-TR-18). Open without health
// consent. Its own chunk (QG-18, D-481). An empty journal shows its message and writes no file.
import { useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tJournal } from '@reps/i18n/export-journal';
import { civilDateAt } from '@reps/shared/time';
import { Button, Icon } from '../../../ui-kit/index.ts';
import { formatJournalExport, journalIsEmpty } from '@reps/domain-transfer/model';
import type { SaveFile, TransferContext } from './shared.tsx';

export default function JournalExportSection({ ctx, save }: { ctx: TransferContext; save: SaveFile }): ReactElement {
  const [state, setState] = useState<'idle' | 'preparing' | 'none' | 'failed' | 'done'>('idle');

  const download = async () => {
    setState('preparing');
    const found = await ctx.data.exportJournal();
    if (!found.ok) return setState('failed');
    if (journalIsEmpty(found.value)) return setState('none');
    save(formatJournalExport(found.value, civilDateAt(ctx.now(), ctx.zone)));
    setState('done');
  };

  return (
    <section className="card export__food" aria-labelledby="export-journal-title">
      <h2 id="export-journal-title" className="export__title">
        <span className="import__badge import__badge--accent">
          <Icon name="file" />
        </span>
        {tJournal('exportJournal.title')}
      </h2>
      <p>{tJournal('exportJournal.scope')}</p>
      <Button
        variant="secondary"
        icon="download"
        busy={state === 'preparing'}
        onPress={() => void download()}
        {...(ctx.online ? {} : { blockedReason: t('export.needsOnline') })}
      >
        {tJournal('exportJournal.download')}
      </Button>
      <div role="status">
        {state === 'preparing' ? <p>{t('export.preparing')}</p> : null}
        {state === 'none' ? <p>{tJournal('exportJournal.none')}</p> : null}
        {state === 'done' ? <p>{t('export.downloaded')}</p> : null}
      </div>
      {state === 'failed' ? (
        <p className="field__error" role="alert">
          {t('export.failed')}
        </p>
      ) : null}
    </section>
  );
}
