// SCR-111 Notification delivery settings (Task 110, PT-035; F-009; ADR-040): where reminders and digests are delivered
// (email and the in-app prompt, no push) and the way to each reminder's own settings. Nothing is stored here.
import { useEffect, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { tReminders } from '@reps/i18n/reminders';
import { ListRow } from '../../../ui-kit/index.ts';
import './identity.css';

export interface NotificationSettingsScreenProps {
  /** The meal reminders path; absent while F-040 is off (ADR-015). */
  mealRemindersHref?: string;
}

export function NotificationSettingsScreen({ mealRemindersHref }: NotificationSettingsScreenProps): ReactElement {
  useEffect(() => {
    document.title = `${tReminders('notifications.title')} · ${t('shell.wordmark')}`;
  }, []);
  return (
    <div className="screen notifications">
      <h1 tabIndex={-1} className="screen__title">
        {tReminders('notifications.title')}
      </h1>
      <div className="card">
        <p>{tReminders('notifications.intro')}</p>
        <p>{tReminders('notifications.appWorks')}</p>
      </div>
      {mealRemindersHref ? (
        <div className="card">
          <ListRow to={mealRemindersHref} title={tReminders('notifications.mealLink')} />
        </div>
      ) : null}
    </div>
  );
}
