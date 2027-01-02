// SCR-061 Admin (Task 901, ADR-031; native counterpart of the web's identity/ui/AdminScreen.tsx and its route guard,
// app/screens-admin.tsx): the default mode and surface for devices with no choice, and whether glass is allowed. The
// database is asked whether the account is an admin (anyone else sees "not found") and refuses every write of a
// non-admin (`denied`, ADR-009). Each change is one command with the revision that was read; the values the database
// answers are applied on this device at once.
import { t } from '@reps/i18n';
import { MODES, SURFACES, type Mode, type Surface } from '@reps/shared/appearance';
import type { AccountId } from '@reps/shared/ids';
import type { AppSettingKey, AppSettings } from '@reps/domain-identity';
import { AppText, BackControl, Card, ChoiceGroup, OfflineBanner, Screen, StatusBanner } from '@reps/ui-native';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useAppearance } from '../../platform/appearance.tsx';
import { newOperationId } from '../../platform/commands.ts';
import { useOnline } from '../../platform/network.ts';
import { useSession } from '../../session/session.tsx';
import { LoadingLine, useAccountGuard } from '../ui.tsx';
import { useLoad } from '../useLoad.ts';
import { RetryBlock } from '../RetryBlock.tsx';

type Status = 'saved' | 'stale' | 'denied' | 'failed';

export function AdminScreen() {
  const guard = useAccountGuard();
  if ('redirect' in guard) return guard.redirect;
  return <AdminGate accountId={guard.accountId} />;
}

function AdminGate({ accountId }: { accountId: AccountId }) {
  const { identity } = useSession();
  const router = useRouter();
  const online = useOnline();
  const read = useCallback(() => identity.isAdmin(), [identity]);
  const [allowed, reload] = useLoad(read, { key: accountId });
  const admin = allowed.status === 'ready' && allowed.value;

  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      {online ? null : <OfflineBanner message={t('banner.offline')} />}
      {allowed.status === 'loading' ? <LoadingLine /> : null}
      {admin ? <Settings accountId={accountId} /> : null}
      {allowed.status === 'error' ? <RetryBlock onRetry={reload} error={allowed.error} /> : null}
      {allowed.status === 'ready' && !admin ? (
        <AppText accessibilityRole="header" variant="title">
          {t('notFound.title')}
        </AppText>
      ) : null}
    </Screen>
  );
}

function Settings({ accountId }: { accountId: AccountId }) {
  const { identity } = useSession();
  const { setDefaults } = useAppearance();
  const read = useCallback(() => identity.getAppSettings(), [identity]);
  const [load, reload] = useLoad(read, { key: accountId });
  const [status, setStatus] = useState<Status | null>(null);
  const [sending, setSending] = useState(false);
  const settings: AppSettings | null = load.status === 'ready' ? load.value : null;

  useEffect(() => {
    if (settings) setDefaults(settings.defaults);
  }, [settings, setDefaults]);

  const change = async (key: AppSettingKey, value: string) => {
    if (!settings) return;
    setSending(true);
    // Cleared so the same answer on this attempt is spoken again.
    setStatus(null);
    const sent = await identity.setAppSetting(
      { key, value, baseRevision: settings.revisions[key] },
      { operationId: newOperationId(), accountId },
    );
    setSending(false);
    if (sent.ok) setStatus('saved');
    else if (sent.error.kind === 'stale_revision') setStatus('stale');
    else setStatus(sent.error.kind === 'denied' ? 'denied' : 'failed');
    if (sent.ok || sent.error.kind === 'stale_revision') reload();
  };

  return (
    <>
      <AppText accessibilityRole="header" variant="title">
        {t('admin.title')}
      </AppText>
      {load.status === 'loading' ? <LoadingLine /> : null}
      {load.status === 'error' ? <RetryBlock onRetry={reload} error={load.error} /> : null}
      {settings ? (
        <>
          <AppText>{t('admin.intro')}</AppText>
          <Card>
            <ChoiceGroup<Mode>
              legend={t('admin.defaultMode')}
              value={settings.defaults.mode}
              options={MODES.map((value) => ({ value, label: t(`appearance.mode.${value}`) }))}
              disabled={sending}
              onChange={(value) => void change('default_mode', value)}
            />
          </Card>
          <Card>
            <ChoiceGroup<Surface>
              legend={t('admin.defaultSurface')}
              value={settings.defaults.surface}
              options={SURFACES.map((value) => ({ value, label: t(`appearance.surface.${value}`) }))}
              disabled={sending}
              onChange={(value) => void change('default_surface', value)}
            />
          </Card>
          <Card>
            <ChoiceGroup<'true' | 'false'>
              legend={t('admin.glassAllowed')}
              value={settings.defaults.glassAllowed ? 'true' : 'false'}
              options={[
                { value: 'true', label: t('admin.yes') },
                { value: 'false', label: t('admin.no') },
              ]}
              disabled={sending}
              onChange={(value) => void change('glass_allowed', value)}
            />
          </Card>
          {status === null ? null : (
            <StatusBanner
              tone={status === 'saved' ? 'info' : 'error'}
              message={status === 'failed' ? t('error.generic') : t(`admin.${status}`)}
            />
          )}
        </>
      ) : null}
    </>
  );
}
