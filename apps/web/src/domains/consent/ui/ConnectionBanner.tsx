// CMP-169 ConnectedBanner (SCR-010 slot, WP-058; UIAC-SCR010-03): shown only right after an acceptance, from the note
// SCR-032 leaves in the tab session; dismissible. "Conexiune cu {trainer} · Partajat: {categories}", from the
// server's answer to the acceptance (no optimistic value).
import { useEffect, useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Button } from '../../../ui-kit/index.ts';
import { CATEGORIES } from '@reps/domain-consent/model';
import { categoryList } from './format.ts';
import { acceptedNote, dismissAccepted } from './held.ts';
import './consent.css';

export function ConnectionBanner({ sharingHref }: { sharingHref: (relationshipId: string) => string }): ReactElement {
  // Read after mount: the live region is there first, so the text that arrives in it is announced.
  const [note, setNote] = useState<ReturnType<typeof acceptedNote>>(null);
  useEffect(() => {
    const timer = setTimeout(() => setNote(acceptedNote()));
    return () => clearTimeout(timer);
  }, []);
  const shared = note ? CATEGORIES.filter((c) => note[c] === 'shared') : [];
  return (
    <div role="status">
      {note ? (
        <div className="consent__banner">
          <a className="link" href={sharingHref(note.relationshipId)}>
            {t('journal.connected', { trainer: note.trainer, categories: categoryList(shared) })}
          </a>
          <Button
            variant="text"
            onPress={() => {
              dismissAccepted();
              setNote(null);
            }}
          >
            {t('action.close')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
