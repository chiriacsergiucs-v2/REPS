// SCR-040 Invite a client (F-020, D-318, D-319): a private label (and the account's display name, asked only when it has
// none) creates an invitation; its code is shown once (D-410). A create answered from its receipt carries no secret, so the
// screen offers a new code (C-CO-01 → C-CO-02). Retrying an unconfirmed create reuses the operation id (one invitation).
// The link (Task 722, owner decision of Question 176): the web's `<root>/invitatie#<token>` is offered through the system
// share sheet when this build has the web address (EXPO_PUBLIC_WEB_ORIGIN, platform/web-origin.ts); without it only the
// code is shown. The token stays in this screen's state (UI-D25, D-410).
import { consentData, formatCode, invitationLink } from '@reps/domain-consent';
import { t } from '@reps/i18n';
import type { Uuid } from '@reps/shared/ids';
import {
  AppText,
  BackControl,
  Button,
  Screen,
  StatusBanner,
  type SubmitAttempt,
  TextField,
  useAnnounce,
  useSubmitErrors,
  Card,
  HeroImage,
  useTheme,
} from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Share, View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useOnline } from '../../platform/network.ts';
import { webRoot } from '../../platform/web-origin.ts';
import { useAccount, useSession } from '../../session/session.tsx';
import { stillHeld } from '../held-answer.ts';
import { spellCode } from './spell-code.ts';
import { RetryBlock } from '../RetryBlock.tsx';

export function InviteScreen() {
  const router = useRouter();
  const theme = useTheme();
  const online = useOnline();
  const { identity } = useSession();
  const account = useAccount();
  // True when the account has no display name (asked only then); null while the profile loads.
  const [askName, setAskName] = useState<boolean | null>(null);
  const [name, setName] = useState('');
  const [label, setLabel] = useState('');
  const [errors, setErrors] = useState<{ name?: string; label?: string; form?: string }>({});
  const [attempt, setAttempt] = useState<SubmitAttempt | null>(null);
  const fieldRef = useSubmitErrors(attempt);
  const [busy, setBusy] = useState(false);
  // Each command keeps its operation id until a definitive answer (`runWithPending`, BR-019).
  const [held, setHeld] = useState(false);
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

  // A new code replaces the form silently otherwise.
  useAnnounce(issued ? t('invite.code') : null, { everywhere: true });

  const create = async () => {
    if (busy || askName === null) return;
    const next: typeof errors = {};
    if (askName && name.trim() === '') next.name = t('invite.nameRequired');
    if (label.trim() === '') next.label = t('invite.labelRequired');
    setErrors(next);
    if (next.name || next.label) {
      setAttempt({
        messages: [next.name, next.label].filter((message) => message !== undefined),
        field: next.name ? 'name' : 'label',
      });
      return;
    }
    if (!online) {
      setAttempt({ messages: [t('error.offlineWrite')] });
      setErrors({ form: t('error.offlineWrite') });
      return;
    }
    setBusy(true);
    if (askName) {
      const input = { displayName: name.trim() };
      const saved = await runWithPending(pendingKey(account.id, 'identity_update_name'), input, (operationId) =>
        identity.updateDisplayName(input, { operationId, accountId: account.id }),
      );
      if (!saved.ok) {
        setBusy(false);
        const kind = saved.error.kind;
        if (kind === 'unconfirmed') setErrors({ form: t('state.unconfirmed') });
        else if (kind === 'offline') setErrors({ form: t('error.offlineWrite') });
        else setErrors({ form: t('error.generic') });
        return;
      }
      setAskName(false);
    }
    const result = await runWithPending(pendingKey(account.id, 'consent_create_invitation'), { label }, (operationId) =>
      consentData.createInvitation({ label }, { operationId, accountId: account.id }),
    );
    setBusy(false);
    setHeld((before) => stillHeld(result, before));
    if (result.ok) {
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
    if (e.kind === 'invalid' && e.field === 'label') setErrors({ label: t('invite.labelRequired') });
    else if (e.kind === 'offline') setErrors({ form: t('error.offlineWrite') });
    else setErrors({ form: t('error.generic') });
  };

  const reissueWithheld = async () => {
    if (!withheld || busy) return;
    // Cleared so the same failure on this attempt is spoken again.
    setErrors({});
    setBusy(true);
    const list = await consentData.listPendingInvitations();
    const row = list.ok ? list.value.find((p) => p.id === withheld) : undefined;
    const input = row ? { invitationId: row.id, baseRevision: row.revision } : null;
    const result = input
      ? await runWithPending(pendingKey(account.id, 'consent_reissue_invitation', withheld), input, (operationId) =>
          consentData.reissueInvitation(input, { operationId, accountId: account.id }),
        )
      : null;
    setBusy(false);
    if (result?.ok && 'code' in result.value) {
      setWithheld(null);
      setIssued(result.value.code);
      setIssuedToken(result.value.token);
    } else {
      const failed = result ?? list;
      const kind = failed.ok ? null : failed.error.kind;
      setErrors({
        form: t(
          kind === 'offline' ? 'error.offlineWrite' : kind === 'unconfirmed' ? 'state.unconfirmed' : 'error.generic',
        ),
      });
    }
  };

  // The link to share: only when this build has the web address and an invitation with its token was just issued.
  const link = webRoot !== null && issuedToken !== null ? invitationLink(webRoot, '/invitatie', issuedToken) : null;

  // While a create is held its operation id goes out again on Retry, so the label it sent stays as it was (a changed
  // payload under the same id is refused, Task 785); an unconfirmed name save keeps the name the same way.
  const unconfirmed = errors.form === t('state.unconfirmed');
  const labelLocked = busy || held || unconfirmed;
  const nameLocked = busy || unconfirmed;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <HeroImage art="invita-un-client" variant="banner" />
      <AppText variant="title">{t('invite.title')}</AppText>
      {issued ? (
        <Card>
          <AppText>{t('invite.code')}</AppText>
          <AppText variant="display" selectable accessibilityLabel={spellCode(issued)}>
            {formatCode(issued)}
          </AppText>
          <AppText color="muted">{t('invite.sendHint')}</AppText>
          <View style={{ flexDirection: 'row', gap: theme.spacing.space2 }}>
            {link !== null ? (
              <View style={{ flex: 1 }}>
                <Button
                  label={t('invite.shareLink')}
                  onPress={() => void Share.share({ message: link }).catch(() => undefined)}
                />
              </View>
            ) : null}
            <View style={{ flex: 1 }}>
              <Button
                label={t('invite.share')}
                variant={link !== null ? 'secondary' : 'primary'}
                onPress={() => void Share.share({ message: formatCode(issued) }).catch(() => undefined)}
              />
            </View>
          </View>
        </Card>
      ) : withheld ? (
        <Card>
          <AppText accessibilityRole="alert">{t('invite.withheld')}</AppText>
          <Button label={t('pending.reissue')} disabled={busy} onPress={() => void reissueWithheld()} />
          {errors.form ? <StatusBanner tone="error" message={errors.form} /> : null}
        </Card>
      ) : (
        <Card>
          {askName ? (
            <TextField
              ref={fieldRef('name')}
              label={t('invite.displayName')}
              value={name}
              onChangeText={setName}
              editable={!nameLocked}
              autoComplete="name"
              {...(errors.name ? { errorText: errors.name } : {})}
            />
          ) : null}
          <TextField
            ref={fieldRef('label')}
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
        </Card>
      )}
    </Screen>
  );
}
