// Question 763: drive the native date field (src/features/DateField.tsx) under Jest. The picker module is mocked in
// tests/setup.ts: on iOS (Jest's platform) the field opens a sheet whose picker is the host view `date-time-picker`; the
// helper fires its change with the wanted value and presses Gata, as a person scrolls the calendar and confirms.
import { t } from '@reps/i18n';
import { fireEvent, screen } from '@testing-library/react-native';
import { toPickerDate } from '../../src/features/DateField.tsx';

/**
 * Opens the date field named `label` (the `index`-th when a screen has two with that label), picks `value` ('YYYY-MM-DD'
 * or 'YYYY-MM-DDTHH:MM') and confirms with Gata.
 */
export async function pickDate(label: string, value: string, index = 0): Promise<void> {
  const date = toPickerDate(value, value.includes('T') ? 'datetime' : 'date');
  if (!date) throw new Error(`pickDate: ${value} is not a date the picker can show`);
  const fields = await screen.findAllByRole('button', { name: label });
  const field = fields[index];
  if (!field) throw new Error(`pickDate: no date field ${label} at ${index}`);
  await fireEvent.press(field);
  await fireEvent(await screen.findByTestId('date-time-picker'), 'change', { type: 'set' }, date);
  await fireEvent.press(screen.getByRole('button', { name: t('datePicker.done') }));
}
