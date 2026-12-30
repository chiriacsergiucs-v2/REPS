// The format and area of the own profile (Task 501, F-077), on SCR-121. They are saved by their own command, which moves
// the profile's revision: the editor takes the answered profile, so its next save is not refused as stale.
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { t } from '@reps/i18n';
import { tS3 } from '@reps/i18n/screens-s3';
import type { SearchData, SetSearchTermsError } from '@reps/domain-discovery/data';
import { SEARCH_TERM_MAX, type SearchTerms, type TrainerProfile } from '@reps/domain-discovery/model';
import type { AccountId } from '@reps/shared/ids';
import {
  Button,
  LoadingState,
  ReadError,
  readFailureText,
  TextField,
  useLoad,
  useToast,
} from '../../../ui-kit/index.ts';

export interface SearchTermsSectionProps {
  data: SearchData;
  accountId: AccountId;
  revision: number;
  /** The editor's own command is running. */
  locked: boolean;
  onSaved: (profile: TrainerProfile) => void;
  /** The profile was changed elsewhere: the editor takes the newer version. */
  onStale: (current: TrainerProfile) => void;
  onDirty: (dirty: boolean) => void;
}

export function SearchTermsSection(props: SearchTermsSectionProps): ReactElement {
  const { data, accountId } = props;
  // No refetch on focus, as the editor: it would compete with the text being typed.
  const [terms, reload] = useLoad(
    useCallback(() => data.getOwnSearchTerms({ accountId }), [data, accountId]),
    { refocus: false },
  );
  return (
    <section className="discovery__section">
      <h2>{tS3('discovery.terms.title')}</h2>
      <p className="field__hint">{tS3('discovery.terms.hint')}</p>
      {terms.status === 'loading' ? <LoadingState rows={2} /> : null}
      {terms.status === 'error' ? <ReadError text={readFailureText(terms.error)} onRetry={reload} /> : null}
      {terms.status === 'ready' ? <Fields {...props} initial={terms.value} /> : null}
    </section>
  );
}

const failureText = (error: SetSearchTermsError): string => {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unconfirmed') return t('state.unconfirmed');
  if (error.kind === 'unauthenticated') return t('auth.expired');
  return tS3(error.kind === 'stale_revision' ? 'discovery.terms.stale' : 'discovery.terms.failed');
};

function Fields({
  data,
  accountId,
  revision,
  locked,
  onSaved,
  onStale,
  onDirty,
  initial,
}: SearchTermsSectionProps & { initial: SearchTerms }): ReactElement {
  const toast = useToast();
  const [saved, setSaved] = useState(initial);
  const [terms, setTerms] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const inFlight = useRef(false);

  const change = (next: SearchTerms) => {
    setTerms(next);
    onDirty(next.format.trim() !== saved.format || next.area.trim() !== saved.area);
  };
  const tooLong = (text: string): { error?: string } =>
    [...text.trim()].length > SEARCH_TERM_MAX
      ? { error: tS3('discovery.terms.tooLong', { max: String(SEARCH_TERM_MAX) }) }
      : {};

  const save = async () => {
    if (inFlight.current || tooLong(terms.format).error || tooLong(terms.area).error) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    const input = { format: terms.format.trim(), area: terms.area.trim(), baseRevision: revision };
    const result = await runWithPending(pendingKey(accountId, 'discovery_set_search_terms'), input, (operationId) =>
      data.setSearchTerms(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setBusy(false);
    if (result.ok) {
      const next = { format: input.format, area: input.area };
      setSaved(next);
      setTerms(next);
      onDirty(false);
      onSaved(result.value);
      toast.show({ text: tS3('discovery.terms.saved'), tone: 'ok' });
      return;
    }
    if (result.error.kind === 'stale_revision' && 'current' in result.error) onStale(result.error.current);
    setFailure(failureText(result.error));
  };

  return (
    <>
      <TextField
        label={tS3('discovery.search.format')}
        value={terms.format}
        onChange={(format) => change({ ...terms, format })}
        hint={tS3('discovery.terms.formatHint')}
        readOnly={busy}
        {...tooLong(terms.format)}
      />
      <TextField
        label={tS3('discovery.search.area')}
        value={terms.area}
        onChange={(area) => change({ ...terms, area })}
        hint={tS3('discovery.terms.areaHint')}
        readOnly={busy}
        {...tooLong(terms.area)}
      />
      {failure ? (
        <p className="field__error" role="alert">
          {failure}
        </p>
      ) : null}
      <div className="discovery__actions">
        <Button variant="secondary" onPress={() => void save()} busy={busy} locked={locked}>
          {tS3('discovery.terms.save')}
        </Button>
      </div>
    </>
  );
}
