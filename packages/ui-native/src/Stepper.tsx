import { View } from 'react-native';
import { AppText } from './AppText.tsx';
import { IconButton } from './IconButton.tsx';
import { useTheme } from './theme.tsx';

export type StepperProps = {
  /** Already formatted value: a date, a month. */
  value: string;
  previousLabel: string;
  nextLabel: string;
  onPrevious: () => void;
  onNext: () => void;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  /** The value names the section below it. */
  header?: boolean;
};

/** CMP-022 DateStepper: previous and next around the value, on one line. The value is a polite live region. */
export function Stepper({
  value,
  previousLabel,
  nextLabel,
  onPrevious,
  onNext,
  previousDisabled = false,
  nextDisabled = false,
  header = false,
}: StepperProps) {
  const theme = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.space2 }}>
      <IconButton icon="chevron-left" label={previousLabel} disabled={previousDisabled} onPress={onPrevious} />
      <View style={{ flex: 1, alignItems: 'center' }}>
        <AppText
          {...(header ? { accessibilityRole: 'header' as const } : {})}
          accessibilityLiveRegion="polite"
          weight="700"
          align="center"
        >
          {value}
        </AppText>
      </View>
      <IconButton icon="chevron-right" label={nextLabel} disabled={nextDisabled} onPress={onNext} />
    </View>
  );
}
