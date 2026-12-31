// The data controller's identity (ADR-027, LEG-01), shown by SCR-058 and SCR-059: name, CUI, Reg. Com. number and, on the
// notice, the contact. The same labels and pending texts as apps/web/src/app/legal/ControllerDetails.tsx; the values come
// from the build (platform/controller.ts). A placeholder value is visibly marked as one until the owner sets the real ones.
import { controllerRows } from '@reps/app-core/legal';
import { t } from '@reps/i18n';
import type { ControllerParse } from '@reps/shared/controller';
import { AppText, useTheme } from '@reps/ui-native';
import { View } from 'react-native';

export interface ControllerDetailsProps {
  controller: ControllerParse;
  /** The notice also shows the contact (LEG-01); the About screen does not. */
  withContact?: boolean;
}

export function ControllerDetails({ controller, withContact = false }: ControllerDetailsProps) {
  const theme = useTheme();
  // A malformed build value is a configuration fault, shown plainly (the web's build refuses it instead).
  if (!controller.ok) return <AppText accessibilityRole="alert">{t('error.generic')}</AppText>;
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      {controllerRows(controller.value, withContact).map(([label, value]) => (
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
