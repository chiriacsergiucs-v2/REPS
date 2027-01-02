// The two dashboard screens of the Expo app (F-098, Task 759): Journal today (SCR-010) and Trainer home (SCR-069). Both are
// the shared host over the same layout model and commands as the web; a layout saved on one shows on the other after a
// refetch (AC-F098-07). The role is not a switch: the trainer home is linked from Connections once the account has a client
// or a pending invitation (UI-D01).
import { consentData } from '@reps/domain-consent';
import { LOCALE, t } from '@reps/i18n';
import { presetLayout } from '@reps/shared/dashboard-presets';
import { tWidgets } from '@reps/i18n/widgets';
import { AppText, BackControl, Screen, Card, HeroImage, IconListRow, useTheme } from '@reps/ui-native';
import { tS1 } from '@reps/i18n/screens-s1';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { View } from 'react-native';
import { useJournalContext } from '../journal-context.ts';
import { FEATURE_F_017, FEATURE_F_018, FEATURE_F_073, FEATURE_F_109, FEATURE_F_141 } from '../feature-constants.ts';
import { HISTORY_HREF, TODAY_HREF, WEEKLY_HREF } from '../routes.ts';
import { QuestionnairePrompt } from './QuestionnairePrompt.tsx';
import { TrainerAccess } from './TrainerAccess.tsx';
import { VolumeTile } from './VolumeTile.tsx';
import { WeightTile } from './WeightTile.tsx';
import { useAccountGuard } from '../ui.tsx';
import { DashboardHost } from './Host.tsx';
import { PresetList } from './PresetList.tsx';
import { ALL_ENABLED, CLIENT_HOME_REGISTRY, homeTitle, TRAINER_HOME_REGISTRY } from './registries.ts';
import { CLIENT_HOME_VIEWS, TRAINER_HOME_VIEWS } from './views.tsx';

const HOME_DEFAULT = presetLayout('daily', CLIENT_HOME_REGISTRY);

/** "vineri, 1 ian.": today's date beside the title, as on the web. */
function DayLine() {
  const { today } = useJournalContext();
  const text = new Intl.DateTimeFormat(LOCALE, {
    timeZone: 'UTC',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${today}T00:00:00Z`));
  return <AppText color="muted">{text.charAt(0).toLocaleUpperCase(LOCALE) + text.slice(1)}</AppText>;
}

export function JournalScreen() {
  const theme = useTheme();
  const guard = useAccountGuard();
  if ('redirect' in guard) return guard.redirect;
  return (
    <Screen scroll>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: theme.spacing.space2,
        }}
      >
        <AppText accessibilityRole="header" variant="title">
          {t('nav.journal')}
        </AppText>
        <DayLine />
      </View>
      <DashboardHost
        surface="client_home"
        accountId={guard.accountId}
        registry={CLIENT_HOME_REGISTRY}
        views={CLIENT_HOME_VIEWS}
        enabled={ALL_ENABLED}
        titleOf={homeTitle}
        // Daily Command Center (ADR-053).
        defaults={HOME_DEFAULT}
      />
      {/* Side by side as drawn; a tile with nothing to say takes no room. */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.space2 }}>
        {FEATURE_F_141 ? <WeightTile accountId={guard.accountId} /> : null}
        {FEATURE_F_018 ? <VolumeTile accountId={guard.accountId} /> : null}
      </View>
      {FEATURE_F_073 ? <QuestionnairePrompt accountId={guard.accountId} /> : null}
      <TrainerAccess />
      {FEATURE_F_109 ? (
        <Card>
          <IconListRow icon="check" label={tS1('plan.today.title')} onClick={() => router.push(TODAY_HREF)} />
        </Card>
      ) : null}
      {FEATURE_F_017 && FEATURE_F_018 ? (
        <Card>
          <IconListRow icon="calendar" label={t('weekly.title')} onClick={() => router.push(WEEKLY_HREF)} />
          <IconListRow icon="history" label={t('charts.title')} onClick={() => router.push(HISTORY_HREF)} />
        </Card>
      ) : null}
    </Screen>
  );
}

export function ProgressScreen() {
  const guard = useAccountGuard();
  if ('redirect' in guard) return guard.redirect;
  return (
    <Screen scroll>
      <HeroImage art="progres" variant="banner" />
      <AppText accessibilityRole="header" variant="title">
        {t('progressHub.title')}
      </AppText>
      <PresetList preset="progress" />
    </Screen>
  );
}

export function TrainerHomeScreen() {
  const guard = useAccountGuard();
  const connections = useCallback(async () => {
    const listed = await consentData.listMyConnections();
    return listed.ok ? listed.value : null;
  }, []);
  if ('redirect' in guard) return guard.redirect;
  return (
    <Screen scroll>
      <BackControl label={t('action.back')} onPress={() => router.back()} />
      <AppText accessibilityRole="header" variant="title">
        {tWidgets('trainerHome.title')}
      </AppText>
      <DashboardHost
        surface="trainer_home"
        accountId={guard.accountId}
        registry={TRAINER_HOME_REGISTRY}
        views={TRAINER_HOME_VIEWS}
        enabled={ALL_ENABLED}
        titleOf={homeTitle}
        connections={connections}
        empty={tWidgets('trainerHome.empty')}
      />
    </Screen>
  );
}
