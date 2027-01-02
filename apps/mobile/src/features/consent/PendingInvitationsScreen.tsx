// SCR-041 Pending invitations (F-067, BR-043; D-462: each row is labelled Valabilă or Expirată). The list is the issuer's own
// pending rows as the database returns them; "În așteptare" means not yet accepted, never delivered or seen (AC-F067-04).
// Reissue shows the new code once; a row accepted or cancelled elsewhere is removed with "Invitația nu mai este în
// așteptare."; a stale revision refetches the list (RV3-011). The same states as
// apps/web/src/domains/consent/ui/PendingInvitationsScreen.tsx.
import {
  consentData,
  formatCode,
  type InvitationChangeError,
  type IssuedInvitation,
  type PendingInvitation,
} from '@reps/domain-consent';
import { t, formatDay, reissueText } from '@reps/i18n';
import { tAuditW4 } from '@reps/i18n/audit-w4';
import {
  AppText,
  BackControl,
  Button,
  Card,
  ConfirmDialog,
  HeroImage,
  Screen,
  StatusBanner,
  useAnnounce,
  useTheme,
} from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { pendingKey, runWithPending } from '../../platform/journal.ts';
import { useAccount } from '../../session/session.tsx';
import { RetryBlock } from '../RetryBlock.tsx';
import { useLoad } from '../useLoad.ts';
import { useSingleFlight } from '../use-single-flight.ts';
import { LoadingLine } from '../ui.tsx';
import { spellCode } from './spell-code.ts';

const statusLine = (row: PendingInvitation): string =>
  row.validity === 'expired' ? t('pending.expired') : `${t('pending.status')} · ${t('pending.valid')}`;

type Ask = { kind: 'reissue' | 'cancel'; row: PendingInvitation };

export function PendingInvitationsScreen() {
  const router = useRouter();
  const theme = useTheme();
  const account = useAccount();
  const [list, reload] = useLoad(useCallback(() => consentData.listPendingInvitations(), []));
  const [gone, setGone] = useState<ReadonlySet<string>>(new Set());
  const [ask, setAsk] = useState<Ask | null>(null);
  const [issued, setIssued] = useState<{ label: string; code: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [notice, setNotice] = useState(false);
  // The row whose reissue was answered from its receipt, which carries no code (D-410).
  const [withheld, setWithheld] = useState<string | null>(null);

  // The new code shows at the top, away from the button that asked for it.
  useAnnounce(issued ? tAuditW4('a11y.codeIssued', { item: issued.label }) : null, { everywhere: true });

  // One reissue or cancel at a time.
  const [busy, once] = useSingleFlight();

  const run = async ({ kind, row }: Ask) => {
    setAsk(null);
    setFailed(false);
    setNotice(false);
    setWithheld(null);
    const input = { invitationId: row.id, baseRevision: row.revision };
    // The operation id is kept until a definitive answer (`runWithPending`, BR-019).
    const result = await runWithPending<unknown, InvitationChangeError>(
      pendingKey(account.id, `consent_${kind}_invitation`, row.id),
      input,
      (operationId) => {
        const opts = { operationId, accountId: account.id };
        return kind === 'reissue'
          ? consentData.reissueInvitation(input, opts)
          : consentData.cancelInvitation(input, opts);
      },
    );
    if (result.ok) {
      const reissued = kind === 'reissue' ? (result.value as IssuedInvitation) : null;
      if (reissued && 'code' in reissued) {
        setIssued({ label: row.label, code: reissued.code });
      } else if (kind === 'reissue') {
        setIssued(null); // the code on screen, if any, belongs to an earlier answer
        setWithheld(row.id);
      }
      reload();
      return;
    }
    const e = result.error;
    if (e.kind === 'not_found' || (e.kind === 'invalid' && e.field === 'status')) {
      setGone((g) => new Set(g).add(row.id));
      setNotice(true);
      reload();
    } else if (e.kind === 'stale_revision') {
      reload();
    } else {
      setFailed(true);
    }
  };

  const rows = list.status === 'ready' ? list.value.filter((r) => !gone.has(r.id)) : [];
  const withheldRow = rows.find((r) => r.id === withheld);
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: theme.spacing.space4,
        }}
      >
        <AppText variant="title">{t('pending.title')}</AppText>
        <HeroImage art="cod-de-invitatie" variant="thumb" />
      </View>
      {issued ? (
        <>
          <AppText>{issued.label}</AppText>
          <AppText variant="display" selectable accessibilityLabel={spellCode(issued.code)}>
            {formatCode(issued.code)}
          </AppText>
          <AppText color="muted">{t('invite.sendHint')}</AppText>
        </>
      ) : null}
      {withheldRow ? (
        <>
          <AppText>{withheldRow.label}</AppText>
          <AppText accessibilityRole="alert">{t('invite.withheld')}</AppText>
          <Button
            label={t('pending.reissue')}
            accessibilityLabel={t('a11y.itemAction', { action: t('pending.reissue'), item: withheldRow.label })}
            disabled={busy}
            onPress={() => once(() => run({ kind: 'reissue', row: withheldRow }))}
          />
        </>
      ) : null}
      {notice ? <StatusBanner message={t('pending.gone')} /> : null}
      {failed ? <StatusBanner tone="error" message={t('error.generic')} /> : null}
      {list.status === 'loading' ? <LoadingLine /> : null}
      {list.status === 'error' ? <RetryBlock onRetry={reload} error={list.error} /> : null}
      {list.status === 'ready' && rows.length === 0 ? <AppText color="muted">{t('pending.empty')}</AppText> : null}
      {rows.map((row) => (
        <Card key={row.id}>
          <AppText accessibilityRole="header">{row.label}</AppText>
          <AppText color="muted">
            {row.reissueCount > 0
              ? `${t('pending.meta', { date: formatDay(row.issuedAt) })} · ${reissueText(row.reissueCount)}`
              : t('pending.meta', { date: formatDay(row.issuedAt) })}
          </AppText>
          <AppText variant="caption">{statusLine(row)}</AppText>
          <Button
            label={t('pending.reissue')}
            accessibilityLabel={t('a11y.itemAction', { action: t('pending.reissue'), item: row.label })}
            variant="secondary"
            disabled={busy}
            onPress={() => setAsk({ kind: 'reissue', row })}
          />
          <Button
            label={t('pending.cancel')}
            accessibilityLabel={t('a11y.itemAction', { action: t('pending.cancel'), item: row.label })}
            variant="danger"
            disabled={busy}
            onPress={() => setAsk({ kind: 'cancel', row })}
          />
        </Card>
      ))}
      <Button label={t('conn.invite')} variant="secondary" onPress={() => router.push('/invite')} />
      <ConfirmDialog
        open={ask !== null}
        title={
          ask?.kind === 'cancel'
            ? t('pending.cancelConfirm', { label: ask.row.label })
            : ask
              ? t('pending.reissueConfirm')
              : ''
        }
        confirmLabel={ask?.kind === 'cancel' ? t('pending.cancel') : t('pending.reissue')}
        cancelLabel={t('action.cancel')}
        tone={ask?.kind === 'cancel' ? 'danger' : 'neutral'}
        onConfirm={() => {
          if (ask) once(() => run(ask));
        }}
        onCancel={() => setAsk(null)}
      />
    </Screen>
  );
}
