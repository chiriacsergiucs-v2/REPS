// CMP-169 ConnectedBanner (SCR-010 slot, WP-058; UIAC-SCR010-03): shown only right after an acceptance, from the note
// SCR-032 leaves in the tab session; dismissible. "Conexiune cu {trainer} · Partajat: {categories}", from the
// server's answer to the acceptance (no optimistic value).
import { useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { Button } from '../../../ui-kit/index.ts';
import { CATEGORIES } from '@reps/domain-consent/model';
import { categoryList } from './format.ts';
import { acceptedNote, dismissAccepted } from './held.ts';
import './consent.css';

export function ConnectionBanner({
  sharingHref,
}: {
  sharingHref: (relationshipId: string) => string;
}): ReactElement | null {
  const [note, setNote] = useState(acceptedNote);
  if (!note) return null;
  const shared = CATEGORIES.filter((c) => note[c] === 'shared');
  return (
    <div className="consent__banner" role="status">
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
  );
}
