// The admin dashboard (Task 694, ADR-031): the default mode and surface for devices with no choice, and whether glass is
// allowed at all. Reached only through the shell's admin guard, which asks the database; this screen sends each change
// as one idempotent command with the revision it read, and the database refuses a non-admin (`denied`). The values the
// database answers are applied on this device at once.
import { useEffect, useState, type ReactElement } from 'react';
import {
  applyAppearance,
  MODES,
  saveDefaults,
  SURFACES,
  type Mode,
  type Surface,
} from '../../../platform/appearance/index.ts';
import { newOperationId } from '@reps/backend';
import { t } from '@reps/i18n';
import type { AccountId } from '@reps/shared/ids';
import { Card, ChoiceGroup, LoadingState, readFailureText, ReadError } from '../../../ui-kit/index.ts';
import type { IdentityData } from '@reps/domain-identity/data';
import type { AppSettingKey, AppSettings } from '@reps/domain-identity/model';
import './identity.css';

export interface AdminScreenProps {
  identity: IdentityData;
  accountId: AccountId;
}

type Status = 'saved' | 'stale' | 'denied' | 'unconfirmed' | 'failed' | null;

export function AdminScreen({ identity, accountId }: AdminScreenProps): ReactElement {
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [failed, setFailed] = useState<{ error: { readonly kind: string } } | null>(null);
  const [status, setStatus] = useState<Status>(null);
  // Bumped by Retry and after each answered write, so the settings are read again.
  const [reads, setReads] = useState(0);

  useEffect(() => {
    document.title = `${t('admin.title')} · ${t('shell.wordmark')}`;
  }, []);

  useEffect(() => {
    let live = true;
    void identity.getAppSettings().then((read) => {
      if (!live) return;
      if (read.ok) {
        setSettings(read.value);
        setFailed(null);
        saveDefaults(read.value.defaults);
        applyAppearance();
      } else setFailed({ error: read.error });
    });
    return () => {
      live = false;
    };
  }, [identity, reads]);

  const change = async (key: AppSettingKey, value: string) => {
    if (!settings) return;
    setStatus(null); // the same answer twice must be announced twice
    const sent = await identity.setAppSetting(
      { key, value, baseRevision: settings.revisions[key] },
      { operationId: newOperationId(), accountId },
    );
    if (sent.ok) setStatus('saved');
    else if (sent.error.kind === 'stale_revision') setStatus('stale');
    else if (sent.error.kind === 'unconfirmed') setStatus('unconfirmed');
    else setStatus(sent.error.kind === 'denied' ? 'denied' : 'failed');
    // An unconfirmed write may have been saved: the settings are read again.
    if (sent.ok || sent.error.kind === 'stale_revision' || sent.error.kind === 'unconfirmed') setReads((n) => n + 1);
  };

  if (failed) {
    return (
      <div className="screen admin">
        <h1 tabIndex={-1} className="screen__title">
          {t('admin.title')}
        </h1>
        <ReadError text={readFailureText(failed.error)} onRetry={() => setReads((n) => n + 1)} />
      </div>
    );
  }
  if (!settings) {
    return (
      <div className="screen admin">
        <h1 tabIndex={-1} className="screen__title">
          {t('admin.title')}
        </h1>
        <LoadingState rows={3} />
      </div>
    );
  }
  const { defaults } = settings;
  return (
    <div className="screen admin">
      <h1 tabIndex={-1} className="screen__title">
        {t('admin.title')}
      </h1>
      <p>{t('admin.intro')}</p>
      <Card>
        <ChoiceGroup<Mode>
          legend={t('admin.defaultMode')}
          value={defaults.mode}
          options={MODES.map((value) => ({ value, label: t(`appearance.mode.${value}`) }))}
          onChange={(value) => void change('default_mode', value)}
        />
      </Card>
      <Card>
        <ChoiceGroup<Surface>
          legend={t('admin.defaultSurface')}
          value={defaults.surface}
          options={SURFACES.map((value) => ({ value, label: t(`appearance.surface.${value}`) }))}
          onChange={(value) => void change('default_surface', value)}
        />
      </Card>
      <Card>
        <ChoiceGroup<'true' | 'false'>
          legend={t('admin.glassAllowed')}
          value={defaults.glassAllowed ? 'true' : 'false'}
          options={[
            { value: 'true', label: t('admin.yes') },
            { value: 'false', label: t('admin.no') },
          ]}
          onChange={(value) => void change('glass_allowed', value)}
        />
      </Card>
      <p role="status">
        {status === null
          ? ''
          : status === 'failed'
            ? t('error.generic')
            : status === 'unconfirmed'
              ? t('state.unconfirmed')
              : t(`admin.${status}`)}
      </p>
    </div>
  );
}
