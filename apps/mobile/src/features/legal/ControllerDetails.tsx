// The data controller's identity (ADR-027, LEG-01), shown by SCR-058 and SCR-059: name, CUI, Reg. Com. number and, on the
// notice, the contact. The same labels and pending texts as apps/web/src/app/legal/ControllerDetails.tsx; the values come
// from the build (platform/controller.ts). A placeholder value is visibly marked as one until the owner sets the real ones.
import { t } from '@reps/i18n';
import type { ControllerIdentity, ControllerParse } from '@reps/shared/controller';
import { AppText, useTheme } from '@reps/ui-native';
import { View } from 'react-native';

export interface ControllerDetailsProps {
  controller: ControllerParse;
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

export function ControllerDetails({ controller, withContact = false }: ControllerDetailsProps) {
  const theme = useTheme();
  // A malformed build value is a configuration fault, shown plainly (the web's build refuses it instead).
  if (!controller.ok) return <AppText accessibilityRole="alert">{t('error.generic')}</AppText>;
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      {rows(controller.value, withContact).map(([label, value]) => (
        <View key={label}>
          <AppText variant="caption" color="muted">
            {label}
          </AppText>
          <AppText>{value}</AppText>
        </View>
      ))}
    </View>
  );
}
