// The date row of a food day, the athlete's and the trainer's view alike: previous, the date, next, and back to today.
import { t } from '@reps/i18n';
import { addDays, type CivilDate } from '@reps/shared/time';
import { AppText, Button, useAnnounce, useTheme } from '@reps/ui-native';
import { View } from 'react-native';
import { shortDate } from './shared.ts';

export function DayStepper({
  date,
  today,
  onChange,
}: {
  date: CivilDate;
  today: CivilDate;
  onChange: (date: CivilDate) => void;
}) {
  const theme = useTheme();
  useAnnounce(shortDate(date, today), { onMount: false }); // iOS has no live region
  return (
    <>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: theme.spacing.space2 }}>
        <Button variant="secondary" label={t('date.prevDay')} onPress={() => onChange(addDays(date, -1))} />
        <View style={{ flexGrow: 1, alignItems: 'center' }}>
          <AppText accessibilityLiveRegion="polite">{shortDate(date, today)}</AppText>
        </View>
        <Button variant="secondary" label={t('date.nextDay')} onPress={() => onChange(addDays(date, 1))} />
      </View>
      {date !== today ? <Button variant="secondary" label={t('date.today')} onPress={() => onChange(today)} /> : null}
    </>
  );
}
