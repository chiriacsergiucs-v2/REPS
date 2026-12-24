// The end-of-rest signal switch of SCR-002 (Task 121, F-048): kept on this device only; nothing is sent.
import { useState, type ReactElement } from 'react';
import { t } from '@reps/i18n';
import { readRestAlert, saveRestAlert } from '../../../platform/device-preferences.ts';
import { Checkbox } from '../../../ui-kit/index.ts';

export function RestAlertSetting(): ReactElement {
  const [on, setOn] = useState(() => readRestAlert());
  return (
    <Checkbox
      label={t('account.restAlert')}
      checked={on}
      onChange={(next) => {
        setOn(next);
        saveRestAlert(next);
      }}
    />
  );
}
