// The data controller's identity (ADR-027, LEG-01), shown by SCR-058 and SCR-059: name, CUI, Reg. Com. number and,
// on the notice, the contact. Labels are `t()` keys; the values come from release configuration (config.controller).
// A placeholder value is visibly marked as one (ADR-027 decision 2) until the release sets the real values (OA-17).
import type { ReactElement } from 'react';
import type { ControllerIdentity, ControllerResult } from '../../platform/controller.ts';
import { t } from '@reps/i18n';
import { ReadError } from '../../ui-kit/index.ts';

export interface ControllerDetailsProps {
  controller: ControllerResult;
  /** The notice also shows the contact (LEG-01); the About screen does not. */
  withContact?: boolean;
}

const mark = (value: string, placeholder: boolean) => (placeholder ? t('legal.placeholder', { value }) : value);

function rows(c: ControllerIdentity, withContact: boolean): ReadonlyArray<readonly [string, string]> {
  const placeholder = (field: ControllerIdentity['placeholders'][number]) => c.placeholders.includes(field);
  return [
    [t('legal.name'), mark(c.name, placeholder('name'))],
    [t('legal.cui'), mark(c.cui, placeholder('cui'))],
    [t('legal.regCom'), c.regCom ?? t('legal.regComPending')],
    ...(withContact ? ([[t('legal.contact'), c.contact ?? t('legal.contactPending')]] as const) : []),
  ];
}

export function ControllerDetails({ controller, withContact = false }: ControllerDetailsProps): ReactElement {
  // The build refuses a malformed value (vite.config.ts); reaching this branch is a configuration fault, shown plainly.
  if (!controller.ok) return <ReadError text={t('error.generic')} />;
  return (
    <dl className="legal__facts">
      {rows(controller.value, withContact).map(([label, value]) => (
        <div key={label} className="legal__fact">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
