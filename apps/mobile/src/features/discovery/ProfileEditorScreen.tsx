// SCR-121 Trainer profile editor on the phone (Task 1069, F-076; web: ProfileEditorScreen). Saving and publishing are
// one command, so readers see exactly what was last saved. Withdrawing sends the saved text, so an unfinished edit never
// keeps a profile public. A save over a newer version keeps the typed text and lets the person choose (BR-020). The
// search terms (F-077) are not selected, so they are not here.
import {
  checkProfile,
  discoveryData,
  EMPTY_PROFILE_TEXT,
  PROFILE_FIELDS,
  PROFILE_MAX,
  profileText,
  sameProfileText,
  type ProfileField,
  type ProfileProblem,
  type ProfileText,
  type PublishProfileError,
  type TrainerProfile,
} from '@reps/domain-discovery';
import { t } from '@reps/i18n';
import { tDiscovery } from '@reps/i18n/discovery';
import type { AccountId } from '@reps/shared/ids';
import {
  AppText,
  BackControl,
  Button,
  Card,
  ConfirmDialog,
  OfflineBanner,
  Screen,
  StatusBanner,
  TextField,
  useSubmitErrors,
  type SubmitAttempt,
} from '@reps/ui-native';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useOnline } from '../../platform/network.ts';
import { useAccount } from '../../session/session.tsx';
import { ConflictPanel } from '../ConflictPanel.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { LoadingLine } from '../ui.tsx';
import { useConfirmLeave } from '../use-confirm-leave.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { ProfileLinkCard } from './ProfileLinkCard.tsx';
import { useReadOnce } from './use-discovery-read.ts';

const back = () => (router.canGoBack() ? router.back() : router.replace('/account'));

const labelOf = (field: ProfileField) => tDiscovery(`discovery.profile.${field}`);
const hintOf = (field: ProfileField): { hint?: string } => {
  if (field === 'name') return { hint: tDiscovery('discovery.profile.nameHint') };
  return field === 'description' ? { hint: tDiscovery('discovery.profile.descriptionHint') } : {};
};

const problemText = (problem: ProfileProblem): string =>
  problem.messageKey === 'discovery.profile.tooLong'
    ? tDiscovery(problem.messageKey, { max: String(PROFILE_MAX[problem.field]) })
    : tDiscovery(problem.messageKey);

const failureText = (error: PublishProfileError): string => {
  if (error.kind === 'offline') return t('error.offlineWrite');
  if (error.kind === 'unconfirmed') return t('state.unconfirmed');
  return error.kind === 'unauthenticated' ? t('auth.expired') : tDiscovery('discovery.profile.failed');
};

export function ProfileEditorScreen() {
  const { id: accountId } = useAccount();
  const online = useOnline();
  const [own, reload] = useReadOnce(useCallback(() => discoveryData.getOwnProfile({ accountId }), [accountId]));
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={back} />
      <AppText variant="title">{tDiscovery('discovery.profile.editorTitle')}</AppText>
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      {own.status === 'loading' ? <LoadingLine /> : null}
      {own.status === 'error' ? <RetryBlock error={own.error} onRetry={reload} /> : null}
      {own.status === 'ready' ? <Editor key={accountId} accountId={accountId} initial={own.value} /> : null}
    </Screen>
  );
}

type Action = 'save' | 'publish' | 'unpublish';

function Editor({ accountId, initial }: { accountId: AccountId; initial: TrainerProfile | null }) {
  // The profile as the server last answered it, and the text in the form.
  const [saved, setSaved] = useState(initial);
  const [text, setText] = useState<ProfileText>(initial ? profileText(initial) : EMPTY_PROFILE_TEXT);
  const [problems, setProblems] = useState<ProfileProblem[]>([]);
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);
  const [busy, once] = useSingleFlight();
  const [failure, setFailure] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  /** The action that met a newer version while the form held unsaved text. */
  const [conflict, setConflict] = useState<Action | null>(null);
  const [confirming, setConfirming] = useState(false);
  /** A newer version was met and the typed text was kept: the saved version is shown beside the form (BR-020). */
  const [kept, setKept] = useState(false);

  const savedText = saved ? profileText(saved) : EMPTY_PROFILE_TEXT;
  const published = saved?.published ?? false;
  const dirty = !sameProfileText(text, savedText);
  useConfirmLeave(dirty);

  const run = async (action: Action, content: ProfileText) => {
    const publish = action === 'publish' || (action === 'save' && published);
    const checked = checkProfile(content, publish);
    setFailure(null);
    setDone(null);
    setKept(false);
    setProblems(checked.ok ? [] : checked.error);
    if (!checked.ok) {
      setAttempt({ messages: checked.error.map(problemText), field: checked.error[0]?.field });
      return;
    }
    const input = { text: checked.value, published: publish, baseRevision: saved?.revision ?? null };
    const result = await runWithPending(pendingKey(accountId, 'discovery_publish_profile'), input, (operationId) =>
      discoveryData.publishProfile(input, { operationId, accountId }),
    );
    if (result.ok) {
      setSaved(result.value);
      setConflict(null);
      // A withdrawal sent the saved text; what was typed and not saved stays in the form.
      if (content === text) setText(profileText(result.value));
      setDone(
        tDiscovery(
          action === 'publish'
            ? 'discovery.profile.publishedDone'
            : action === 'unpublish'
              ? 'discovery.profile.unpublished'
              : 'discovery.profile.saved',
        ),
      );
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
    setDone(null);
    setText((before) => ({ ...before, [field]: value }));
    setProblems((before) => before.filter((problem) => problem.field !== field));
  };
  const locked = busy || conflict !== null;

  return (
    <>
      <AppText>{tDiscovery('discovery.profile.audience')}</AppText>
      <AppText weight="600">
        {tDiscovery(published ? 'discovery.profile.statusPublished' : 'discovery.profile.statusDraft')}
      </AppText>
      <Card>
        {PROFILE_FIELDS.map((field) => {
          const problem = problems.find((p) => p.field === field);
          return (
            <TextField
              key={field}
              ref={fieldRef(field)}
              label={labelOf(field)}
              value={text[field]}
              onChangeText={(value) => setField(field, value)}
              multiline={field !== 'name'}
              editable={!locked}
              {...hintOf(field)}
              {...(problem ? { errorText: problemText(problem) } : {})}
            />
          );
        })}
      </Card>
      {failure ? <StatusBanner tone="error" message={failure} /> : null}
      {done ? <StatusBanner message={done} /> : null}
      {kept ? (
        <Card title={tDiscovery('discovery.profile.savedNow')}>
          <Pane text={savedText} published={published} />
        </Card>
      ) : null}
      {conflict ? (
        <ConflictPanel
          disabled={busy}
          onReapply={() => {
            setConflict(null);
            once(() => run(conflict, text));
          }}
          onDrop={() => {
            setConflict(null);
            setProblems([]);
            setText(savedText);
          }}
        >
          <Card title={t('conflict.current')}>
            <Pane text={savedText} published={published} />
          </Card>
          <Card title={t('conflict.mine')}>
            <Pane text={text} published={conflict === 'publish' || (conflict === 'save' && published)} />
          </Card>
        </ConflictPanel>
      ) : (
        <>
          <Button
            label={tDiscovery(published ? 'discovery.profile.saveChanges' : 'discovery.profile.publish')}
            disabled={busy}
            onPress={() => once(() => run(published ? 'save' : 'publish', text))}
          />
          <Button
            variant="secondary"
            label={tDiscovery(published ? 'discovery.profile.unpublish' : 'discovery.profile.saveDraft')}
            disabled={busy}
            onPress={() => (published ? setConfirming(true) : once(() => run('save', text)))}
          />
        </>
      )}
      {saved?.published ? <ProfileLinkCard profileId={saved.profileId} /> : null}
      <ConfirmDialog
        open={confirming}
        title={tDiscovery('discovery.profile.unpublishConfirm')}
        body={tDiscovery('discovery.profile.unpublishBody')}
        confirmLabel={tDiscovery('discovery.profile.unpublish')}
        cancelLabel={t('action.cancel')}
        tone="danger"
        onConfirm={() => {
          setConfirming(false);
          once(() => run('unpublish', savedText));
        }}
        onCancel={() => setConfirming(false)}
      />
    </>
  );
}

/** One side of a conflict: whether it is published, then its texts. */
function Pane({ text, published }: { text: ProfileText; published: boolean }) {
  return (
    <>
      <AppText color="muted">
        {tDiscovery(published ? 'discovery.profile.statusPublished' : 'discovery.profile.statusDraft')}
      </AppText>
      {PROFILE_FIELDS.map((field) => (
        <View key={field}>
          <AppText weight="700">{labelOf(field)}</AppText>
          <AppText>{text[field].trim() || tDiscovery('discovery.profile.empty')}</AppText>
        </View>
      ))}
    </>
  );
}
