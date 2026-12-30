// SCR-121 Trainer profile editor (Task 499, F-076): the signed-in account's own profile. Saving and publishing are one
// command, so readers see exactly what was last saved. Withdrawing sends the saved text, so an unfinished edit never
// keeps a profile public. A save over a newer version keeps the typed text and lets the person choose (BR-020).
import { useCallback, useRef, useState, type ReactElement } from 'react';
import { pendingKey, runWithPending } from '@reps/backend';
import { t } from '@reps/i18n';
import { tDiscovery } from '@reps/i18n/discovery';
import type { DiscoveryData, PublishProfileError, SearchData } from '@reps/domain-discovery/data';
import {
  checkProfile,
  EMPTY_PROFILE_TEXT,
  PROFILE_MAX,
  profileText,
  sameProfileText,
  type ProfileField,
  type ProfileProblem,
  type ProfileText,
  type TrainerProfile,
} from '@reps/domain-discovery/model';
import type { AccountId } from '@reps/shared/ids';
import {
  Button,
  ConfirmDialog,
  ConflictPanel,
  LoadingState,
  ReadError,
  readFailureText,
  ScreenTitle,
  StatusTag,
  TextField,
  useDiscardGuard,
  useFocusRefusal,
  useFocusWhenLost,
  useLoad,
  useToast,
} from '../../../ui-kit/index.ts';
import { ProfileLinkPanel } from './ProfileLinkPanel.tsx';
import { SearchTermsSection } from './SearchTermsSection.tsx';
import './discovery.css';

export interface ProfileEditorScreenProps {
  data: DiscoveryData;
  search: SearchData;
  accountId: AccountId;
  /** The in-app address of a profile. */
  profileHref: (profileId: string) => string;
  /** The origin the shared link starts with, e.g. "https://example.org". */
  origin: string;
}

const FIELDS: ReadonlyArray<{
  field: ProfileField;
  label: `discovery.profile.${ProfileField}`;
  hint?: 'discovery.profile.nameHint' | 'discovery.profile.descriptionHint';
}> = [
  { field: 'name', label: 'discovery.profile.name', hint: 'discovery.profile.nameHint' },
  { field: 'description', label: 'discovery.profile.description', hint: 'discovery.profile.descriptionHint' },
  { field: 'services', label: 'discovery.profile.services' },
  { field: 'conditions', label: 'discovery.profile.conditions' },
  { field: 'availability', label: 'discovery.profile.availability' },
];

const problemText = (problem: ProfileProblem): string =>
  problem.messageKey === 'discovery.profile.tooLong'
    ? tDiscovery(problem.messageKey, { max: String(PROFILE_MAX[problem.field]) })
    : tDiscovery(problem.messageKey);

const failureText = (error: PublishProfileError): string => {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unconfirmed') return t('state.unconfirmed');
  return error.kind === 'unauthenticated' ? t('auth.expired') : tDiscovery('discovery.profile.failed');
};

export function ProfileEditorScreen(props: ProfileEditorScreenProps): ReactElement {
  const { data, accountId } = props;
  // No refetch on focus: it would compete with the text being typed; a newer version is met at the next save.
  const [own, reload] = useLoad(
    useCallback(() => data.getOwnProfile({ accountId }), [data, accountId]),
    { refocus: false },
  );
  return (
    <div className="screen discovery">
      <ScreenTitle>{tDiscovery('discovery.profile.editorTitle')}</ScreenTitle>
      {own.status === 'loading' ? <LoadingState rows={4} /> : null}
      {own.status === 'error' ? <ReadError text={readFailureText(own.error)} onRetry={reload} /> : null}
      {own.status === 'ready' ? <Editor key={accountId} {...props} initial={own.value} /> : null}
    </div>
  );
}

type Action = 'save' | 'publish' | 'unpublish';

function Editor({
  data,
  search,
  accountId,
  profileHref,
  origin,
  initial,
}: ProfileEditorScreenProps & { initial: TrainerProfile | null }): ReactElement {
  const toast = useToast();
  // The profile as the server last answered it, and the text in the form.
  const [saved, setSaved] = useState(initial);
  const [text, setText] = useState<ProfileText>(initial ? profileText(initial) : EMPTY_PROFILE_TEXT);
  const [problems, setProblems] = useState<ProfileProblem[]>([]);
  const [running, setRunning] = useState<Action | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  /** The action that met a newer version while the form held unsaved text. */
  const [conflict, setConflict] = useState<Action | null>(null);
  const [confirming, setConfirming] = useState(false);
  /** A newer version was met and the typed text was kept: the saved version is shown beside the form (BR-020). */
  const [kept, setKept] = useState(false);
  const inFlight = useRef(false);
  const [box, refused] = useFocusRefusal<HTMLDivElement>();
  const status = useRef<HTMLParagraphElement>(null);

  const savedText = saved ? profileText(saved) : EMPTY_PROFILE_TEXT;
  const published = saved?.published ?? false;
  const dirty = !sameProfileText(text, savedText);
  const [termsDirty, setTermsDirty] = useState(false);
  const discard = useDiscardGuard(dirty || termsDirty);
  // The conflict panel replaces the buttons and leaves again: the status line takes the focus they held.
  useFocusWhenLost(conflict !== null, () => status.current);

  const run = async (action: Action, content: ProfileText) => {
    if (inFlight.current) return;
    const publish = action === 'publish' || (action === 'save' && published);
    const checked = checkProfile(content, publish);
    setFailure(null);
    setKept(false);
    setProblems(checked.ok ? [] : checked.error);
    if (!checked.ok) return refused();
    inFlight.current = true;
    setRunning(action);
    const input = { text: checked.value, published: publish, baseRevision: saved?.revision ?? null };
    const result = await runWithPending(pendingKey(accountId, 'discovery_publish_profile'), input, (operationId) =>
      data.publishProfile(input, { operationId, accountId }),
    );
    inFlight.current = false;
    setRunning(null);
    if (result.ok) {
      setSaved(result.value);
      setConflict(null);
      // A withdrawal sent the saved text; what was typed and not saved stays in the form.
      if (content === text) setText(profileText(result.value));
      const done =
        action === 'publish'
          ? 'discovery.profile.publishedDone'
          : action === 'unpublish'
            ? 'discovery.profile.unpublished'
            : 'discovery.profile.saved';
      toast.show({ text: tDiscovery(done), tone: 'ok' });
      return;
    }
    if (result.error.kind !== 'stale_revision' || !('current' in result.error)) {
      setFailure(failureText(result.error));
      return;
    }
    const { current } = result.error;
    setSaved(current);
    const unsaved = dirty && !sameProfileText(text, current);
    // Reapplying repeats the first press only while the status it was pressed on still holds. A withdrawal or a status
    // changed elsewhere keeps the typed text and asks for a new press, so a draft is never published or sent unasked.
    if (unsaved && action !== 'unpublish' && (current?.published ?? false) === published) {
      setConflict(action);
    } else {
      setConflict(null);
      if (!unsaved) setText(profileText(current));
      setKept(unsaved);
      setFailure(tDiscovery(unsaved ? 'discovery.profile.changedKept' : 'discovery.profile.changedElsewhere'));
    }
  };

  const setField = (field: ProfileField, value: string) => {
    setText((before) => ({ ...before, [field]: value }));
    setProblems((before) => before.filter((problem) => problem.field !== field));
  };
  const error = (field: ProfileField): { error?: string } => {
    const problem = problems.find((p) => p.field === field);
    return problem ? { error: problemText(problem) } : {};
  };

  return (
    <>
      <p>{tDiscovery('discovery.profile.audience')}</p>
      <p ref={status} tabIndex={-1}>
        <StatusTag
          tone={published ? 'ok' : 'neutral'}
          text={tDiscovery(published ? 'discovery.profile.statusPublished' : 'discovery.profile.statusDraft')}
        />
      </p>
      <div ref={box} className="discovery__section">
        {FIELDS.map(({ field, label, hint }) => (
          <TextField
            key={field}
            label={tDiscovery(label)}
            value={text[field]}
            onChange={(value) => setField(field, value)}
            multiline={field !== 'name'}
            readOnly={running !== null || conflict !== null}
            {...(hint ? { hint: tDiscovery(hint) } : {})}
            {...error(field)}
          />
        ))}
      </div>
      {failure ? (
        <p className="field__error" role="alert">
          {failure}
        </p>
      ) : null}
      {kept ? (
        <section className="discovery__section">
          <h2>{tDiscovery('discovery.profile.savedNow')}</h2>
          <Pane text={savedText} published={published} />
        </section>
      ) : null}
      {conflict ? (
        <ConflictPanel
          current={<Pane text={savedText} published={published} />}
          mine={<Pane text={text} published={conflict === 'publish' || (conflict === 'save' && published)} />}
          onReapply={() => {
            setConflict(null);
            void run(conflict, text);
          }}
          onDrop={() => {
            setConflict(null);
            setProblems([]);
            setText(savedText);
          }}
        />
      ) : (
        <div className="discovery__actions">
          <Button
            variant="primary"
            onPress={() => void run(published ? 'save' : 'publish', text)}
            busy={running === (published ? 'save' : 'publish')}
            locked={running !== null}
          >
            {tDiscovery(published ? 'discovery.profile.saveChanges' : 'discovery.profile.publish')}
          </Button>
          <Button
            variant="secondary"
            onPress={() => (published ? setConfirming(true) : void run('save', text))}
            busy={running === (published ? 'unpublish' : 'save')}
            locked={running !== null}
          >
            {tDiscovery(published ? 'discovery.profile.unpublish' : 'discovery.profile.saveDraft')}
          </Button>
        </div>
      )}
      {__FEATURE_F_077__ && saved ? (
        <SearchTermsSection
          data={search}
          accountId={accountId}
          revision={saved.revision}
          locked={running !== null || conflict !== null}
          onSaved={setSaved}
          onStale={(current) => {
            setSaved(current);
            // Unsaved text is kept and the newer version is shown beside it (BR-020).
            if (dirty) setKept(true);
            else setText(profileText(current));
          }}
          onDirty={setTermsDirty}
        />
      ) : null}
      {saved?.published ? <ProfileLinkPanel href={profileHref(saved.profileId)} origin={origin} /> : null}
      <ConfirmDialog
        open={confirming}
        title={tDiscovery('discovery.profile.unpublishConfirm')}
        body={tDiscovery('discovery.profile.unpublishBody')}
        confirmLabel={tDiscovery('discovery.profile.unpublish')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setConfirming(false);
          void run('unpublish', savedText);
        }}
        onCancel={() => setConfirming(false)}
      />
      {discard}
    </>
  );
}

/** One side of a conflict: whether it is published, then its texts. */
function Pane({ text, published }: { text: ProfileText; published: boolean }): ReactElement {
  return (
    <>
      <p>{tDiscovery(published ? 'discovery.profile.statusPublished' : 'discovery.profile.statusDraft')}</p>
      {FIELDS.map(({ field, label }) => (
        <p key={field} className="discovery__text">
          <strong>{tDiscovery(label)}</strong>
          <br />
          {text[field].trim() || tDiscovery('discovery.profile.empty')}
        </p>
      ))}
    </>
  );
}
