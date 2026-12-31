// The data controller's identity (ADR-027, LEG-01), shown by SCR-058 and SCR-059: name, CUI, Reg. Com. number and,
// on the notice, the contact. Labels are `t()` keys; the values come from release configuration (config.controller).
// A placeholder value is visibly marked as one (ADR-027 decision 2) until the release sets the real values (OA-17).
import type { ReactElement } from 'react';
import type { ControllerResult } from '../../platform/controller.ts';
import { controllerRows } from '@reps/app-core/legal';
import { t } from '@reps/i18n';
import { ReadError } from '../../ui-kit/index.ts';

export interface ControllerDetailsProps {
  controller: ControllerResult;
  /** The notice also shows the contact (LEG-01); the About screen does not. */
  withContact?: boolean;
}

export function ControllerDetails({ controller, withContact = false }: ControllerDetailsProps): ReactElement {
  // The build refuses a malformed value (vite.config.ts); reaching this branch is a configuration fault, shown plainly.
  if (!controller.ok) return <ReadError text={t('error.generic')} />;
  return (
    <dl className="legal__facts">
      {controllerRows(controller.value, withContact).map(([label, value]) => (
        <div key={label} className="legal__fact">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
