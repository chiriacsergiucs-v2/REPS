// The end-of-rest signal switch of SCR-002 (Task 121, F-048; web: domains/identity/ui/RestAlertSetting.tsx): kept on this
// device only; nothing is sent.
import { t } from '@reps/i18n';
import { ToggleRow } from '@reps/ui-native';
import { setRestAlert, useRestAlert } from '../../platform/rest-alerts.ts';

export function RestAlertSetting() {
  return (
    <ToggleRow label={t('account.restAlert')} value={useRestAlert()} onValueChange={(on) => void setRestAlert(on)} />
  );
}
