// SCR-040 Invite a client (F-020, D-318, D-319): a private label (and the account's display name, asked only when it has
// none) creates an invitation; its code is shown once (D-410). A create answered from its receipt carries no secret, so the
// screen offers a new code (C-CO-01 → C-CO-02). Retrying an unconfirmed create reuses the operation id (one invitation).
// The link (Task 722, owner decision of Question 176): the web's `<root>/invitatie#<token>` is offered through the system
// share sheet when this build has the web address (EXPO_PUBLIC_WEB_ORIGIN, platform/web-origin.ts); without it only the
// code is shown. The token stays in this screen's state (UI-D25, D-410).
import { consentData, formatCode, invitationLink } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import type { OperationId, Uuid } from '@reps/shared/ids';
import { AppText, Button, Screen, StatusBanner, TextField } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Share } from 'react-native';
import { newOperationId } from '../../platform/commands.ts';
import { useOnline } from '../../platform/network.ts';
import { webRoot } from '../../platform/web-origin.ts';
import { useAccount, useSession } from '../../session/session.tsx';
import { RetryBlock } from '../RetryBlock.tsx';

export function InviteScreen() {
  const router = useRouter();
  const online = useOnline();
  const { identity } = useSession();
  const account = useAccount();
  // True when the account has no display name (asked only then); null while the profile loads.
  const [askName, setAskName] = useState<boolean | null>(null);
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [errors, setErrors] = useState<{ name?: string; label?: string; form?: string }>({});
  const [busy, setBusy] = useState(false);
  // One operation id per pending action (BR-019), kept across retries and reset only after a definitive answer.
  const [operationId, setOperationId] = useState<OperationId | null>(null);
  const nameOp = useRef<OperationId | null>(null);
  const reissueOp = useRef<OperationId | null>(null);
  const [issued, setIssued] = useState<string | null>(null);
  const [issuedToken, setIssuedToken] = useState<string | null>(null);
  const [withheld, setWithheld] = useState<Uuid | null>(null);

  // A create waits for the profile: without it an account with no display name would invite without one (D-318).
  const [profileError, setProfileError] = useState<{ kind: string } | null>(null);
  const [profileAttempt, setProfileAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    void identity.getMyProfile().then((profile) => {
      if (!live) return;
      if (profile.ok) setAskName((profile.value.displayName ?? '').trim() === '');
      else setProfileError(profile.error);
    });
    return () => {
      live = false;
    };
  }, [identity, profileAttempt]);

  const create = async () => {
    if (busy || askName === null) return;
    const next: typeof errors = {};
    if (askName && name.trim() === '') next.name = t('invite.nameRequired');
    if (label.trim() === '') next.label = t('invite.labelRequired');
    setErrors(next);
    if (next.name || next.label) return;
    if (!online) {
      setErrors({ form: t('error.offlineWrite') });
      return;
    }
    setBusy(true);
    if (askName) {
      const nameId = (nameOp.current ??= newOperationId());
      const saved = await identity.updateDisplayName(
        { displayName: name.trim() },
        { operationId: nameId, accountId: account.id },
      );
      if (!saved.ok) {
        setBusy(false);
        const kind = saved.error.kind;
        if (kind === 'unconfirmed') setErrors({ form: t('state.unconfirmed') });
        else if (kind === 'offline') setErrors({ form: t('error.offlineWrite') });
        else {
          nameOp.current = null; // a definitive refusal ends this action
          setErrors({ form: t('error.generic') });
        }
        return;
      }
      nameOp.current = null;
      setAskName(false);
    }
    const id = operationId ?? newOperationId();
    setOperationId(id);
    const result = await consentData.createInvitation({ label }, { operationId: id, accountId: account.id });
    setBusy(false);
    if (result.ok) {
      setOperationId(null);
      if ('code' in result.value) {
        setIssued(result.value.code);
        setIssuedToken(result.value.token);
      } else setWithheld(result.value.invitationId);
      return;
    }
    const e = result.error;
    if (e.kind === 'unconfirmed') {
      setErrors({ form: t('state.unconfirmed') });
      return;
    }
    if (e.kind !== 'offline') setOperationId(null); // an offline answer sends nothing: the retry keeps the id
    if (e.kind === 'invalid' && e.field === 'label') setErrors({ label: t('invite.labelRequired') });
    else if (e.kind === 'offline') setErrors({ form: t('error.offlineWrite') });
    else setErrors({ form: t('error.generic') });
  };

  const reissueWithheld = async () => {
    if (!withheld || busy) return;
    setBusy(true);
    const list = await consentData.listPendingInvitations();
    const row = list.ok ? list.value.find((p) => p.id === withheld) : undefined;
    const reissueId = (reissueOp.current ??= newOperationId());
    const result = row
      ? await consentData.reissueInvitation(
          { invitationId: row.id, baseRevision: row.revision },
          { operationId: reissueId, accountId: account.id },
        )
      : null;
    setBusy(false);
    if (!result || (!result.ok && result.error.kind !== 'unconfirmed' && result.error.kind !== 'offline')) {
      reissueOp.current = null; // a definitive answer ends this action
    }
    if (result?.ok) reissueOp.current = null;
    if (result?.ok && 'code' in result.value) {
      setWithheld(null);
      setIssued(result.value.code);
      setIssuedToken(result.value.token);
    } else setErrors({ form: t('error.generic') });
  };

  // The link to share: only when this build has the web address and an invitation with its token was just issued.
  const link = webRoot !== null && issuedToken !== null ? invitationLink(webRoot, '/invitatie', issuedToken) : null;

  // While a create is held its operation id goes out again on Retry, so the label it sent stays as it was (a changed
  // payload under the same id is refused, Task 785); an unconfirmed name save keeps the name the same way.
  const unconfirmed = errors.form === t('state.unconfirmed');
  const labelLocked = busy || operationId !== null || unconfirmed;
  const nameLocked = busy || unconfirmed;
  return (
    <Screen scroll>
      <Button label={t('action.back')} variant="secondary" onPress={() => router.back()} />
      <AppText variant="title">{t('invite.title')}</AppText>
      {issued ? (
        <>
          <AppText>{t('invite.code')}</AppText>
          <AppText variant="display" selectable>
            {formatCode(issued)}
          </AppText>
          <AppText color="muted">{t('invite.sendHint')}</AppText>
          {link !== null ? (
            <Button
              label={t('invite.shareLink')}
              onPress={() => void Share.share({ message: link }).catch(() => undefined)}
            />
          ) : null}
          <Button
            label={t('invite.share')}
            variant={link !== null ? 'secondary' : 'primary'}
            onPress={() => void Share.share({ message: formatCode(issued) }).catch(() => undefined)}
          />
        </>
      ) : withheld ? (
        <>
          <AppText accessibilityRole="alert">{t('invite.withheld')}</AppText>
          <Button label={t('pending.reissue')} disabled={busy} onPress={() => void reissueWithheld()} />
          {errors.form ? <StatusBanner tone="error" message={errors.form} /> : null}
        </>
      ) : (
        <>
          {askName ? (
            <TextField
              label={t('invite.displayName')}
              value={name}
              onChangeText={setName}
              editable={!nameLocked}
              autoComplete="name"
              {...(errors.name ? { errorText: errors.name } : {})}
            />
          ) : null}
          <TextField
            label={t('invite.label')}
            value={label}
            onChangeText={setLabel}
            editable={!labelLocked}
            autoComplete="off"
            {...(errors.label ? { errorText: errors.label } : {})}
          />
          <AppText variant="caption" color="muted">
            {t('invite.labelHint')}
          </AppText>
          {errors.form ? <StatusBanner tone="error" message={errors.form} /> : null}
          <Button
            label={errors.form === t('state.unconfirmed') ? t('action.retry') : t('invite.create')}
            disabled={busy || askName === null}
            onPress={() => void create()}
          />
          {askName === null && profileError ? (
            <RetryBlock
              error={profileError}
              onRetry={() => {
                setProfileError(null);
                setProfileAttempt((n) => n + 1);
              }}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}
