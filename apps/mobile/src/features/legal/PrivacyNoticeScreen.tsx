// SCR-058 Privacy notice (LEG-04, WP-083, Task 721): the same text keys and sections as
// apps/web/src/app/legal/PrivacyNotice.tsx. Reachable signed out (before an account exists) and signed in. The text is a
// draft the owner approves before release (OA-13); it states only decided facts. The controller's identity comes from
// the build (platform/controller.ts, ADR-027).
import { t, type MessageKey } from '@reps/i18n';
import { AppText, Button, Screen, useTheme } from '@reps/ui-native';
import { View } from 'react-native';
import { controller } from '../../platform/controller.ts';
import { useLegalBack } from './useLegalBack.ts';
import { ControllerDetails } from './ControllerDetails.tsx';

const DATA: ReadonlyArray<MessageKey> = [
  'legal.data.account',
  'legal.data.journal',
  'legal.data.sharing',
  'legal.data.pilot',
  'legal.data.email',
];
const RECIPIENTS: ReadonlyArray<MessageKey> = [
  'legal.recipients.backend',
  'legal.recipients.host',
  'legal.recipients.email',
  'legal.recipients.trainer',
];

function Section({ title, children }: { title: MessageKey; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.space2 }}>
      <AppText accessibilityRole="header" variant="body" color="muted">
        {t(title)}
      </AppText>
      {children}
    </View>
  );
}

const List = ({ keys }: { keys: ReadonlyArray<MessageKey> }) => (
  <>
    {keys.map((key) => (
      <AppText key={key}>{t(key)}</AppText>
    ))}
  </>
);

export function PrivacyNoticeScreen() {
  const back = useLegalBack();
  return (
    <Screen scroll>
      <Button label={t('action.back')} variant="secondary" onPress={back} />
      <AppText variant="title" accessibilityRole="header">
        {t('legal.privacy.title')}
      </AppText>
      <AppText>{t('legal.privacy.intro')}</AppText>
      <Section title="legal.controller.title">
        <AppText>{t('legal.controller.body')}</AppText>
        <ControllerDetails controller={controller} withContact />
      </Section>
      <Section title="legal.data.title">
        <List keys={DATA} />
      </Section>
      <Section title="legal.basis.title">
        <AppText>{t('legal.basis.body')}</AppText>
      </Section>
      <Section title="legal.recipients.title">
        <List keys={RECIPIENTS} />
      </Section>
      <Section title="legal.retention.title">
        <AppText>{t('legal.retention.body')}</AppText>
      </Section>
      <Section title="legal.rights.title">
        <AppText>{t('legal.rights.body')}</AppText>
        <AppText>{t('legal.rights.how')}</AppText>
        <AppText>{t('legal.rights.complaint')}</AppText>
      </Section>
    </Screen>
  );
}
