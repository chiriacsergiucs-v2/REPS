// The data controller's identity rows (ADR-027, LEG-01), once for the web and the Expo app (ADR-041).
import { t } from '@reps/i18n';
import type { ControllerIdentity } from '@reps/shared/controller';

const mark = (value: string, placeholder: boolean) => (placeholder ? t('legal.placeholder', { value }) : value);

export function controllerRows(c: ControllerIdentity, withContact: boolean): ReadonlyArray<readonly [string, string]> {
  const placeholder = (field: ControllerIdentity['placeholders'][number]) => c.placeholders.includes(field);
  return [
    [t('legal.name'), mark(c.name, placeholder('name'))],
    [t('legal.cui'), mark(c.cui, placeholder('cui'))],
    [t('legal.regCom'), c.regCom ?? t('legal.regComPending')],
    ...(withContact ? ([[t('legal.contact'), c.contact ?? t('legal.contactPending')]] as const) : []),
  ];
}
