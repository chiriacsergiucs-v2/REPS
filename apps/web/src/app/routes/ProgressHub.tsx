// SCR-117 Progress Hub (RT-84, ADR-053): the progress-first fixed layout. Composition only (UI-D02); every widget loads
// and fails on its own.
import { useEffect, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { HeroImage } from '../../ui-kit/index.ts';
import { PresetDashboard } from '../dashboard/PresetDashboard.tsx';

export function ProgressHub(): ReactElement {
  useEffect(() => {
    document.title = `${t('progressHub.title')} · ${t('shell.wordmark')}`;
  }, []);
  return (
    <div className="screen progres">
      <div className="progres__head">
        <HeroImage art="progres" variant="banner" />
        <h1 tabIndex={-1} className="screen__title">
          {t('progressHub.title')}
        </h1>
      </div>
      <PresetDashboard preset="progress" />
    </div>
  );
}
