// The date row of a food day, the athlete's and the trainer's view alike: previous, the date, next, and back to today.
import { t } from '@reps/i18n';
import { addDays, type CivilDate } from '@reps/shared/time';
import { Stepper, TextButton, useTheme } from '@reps/ui-native';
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
  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <Stepper
        value={shortDate(date, today)}
        previousLabel={t('date.prevDay')}
        nextLabel={t('date.nextDay')}
        onPrevious={() => onChange(addDays(date, -1))}
        onNext={() => onChange(addDays(date, 1))}
      />
      {date !== today ? (
        <View style={{ flexDirection: 'row', justifyContent: 'center' }}>
          <TextButton label={t('date.today')} onPress={() => onChange(today)} />
        </View>
      ) : null}
    </View>
  );
}
