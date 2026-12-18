// Question 763 (Tasks 745, 741, 708): the native date field. The picker module is mocked in tests/setup.ts: on iOS (Jest's
// platform) the sheet's picker is the host view `date-time-picker`; on Android the dialog opener is a jest.fn whose
// options a test answers. The field produces the text the screens typed before ('YYYY-MM-DD', 'YYYY-MM-DDTHH:MM').
import { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { formatCivilDate, t } from '@reps/i18n';
import type { CivilDate } from '@reps/shared/time';
import { ThemeProvider } from '@reps/ui-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';
import { Platform } from 'react-native';
import {
  DateField,
  dateFieldText,
  fromPickerDate,
  toPickerDate,
  type DateFieldMode,
} from '../../src/features/DateField.tsx';

const LABEL = 'Data';
const androidOpen = DateTimePickerAndroid.open as jest.Mock;

function Harness(props: { start: string; mode?: DateFieldMode; onValue?: (v: string) => void; disabled?: boolean }) {
  const [value, setValue] = useState(props.start);
  return (
    <DateField
      label={LABEL}
      value={value}
      initial="2026-12-18"
      mode={props.mode ?? 'date'}
      disabled={props.disabled ?? false}
      onChange={(next) => {
        setValue(next);
        props.onValue?.(next);
      }}
    />
  );
}
const show = (ui: React.ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);
const field = () => screen.getByRole('button', { name: LABEL });
const set = { type: 'set' } as DateTimePickerEvent;

beforeEach(() => {
  androidOpen.mockReset();
});

describe('value conversion', () => {
  it('keeps the wall-clock fields both ways, so no zone shifts the day', () => {
    expect(fromPickerDate(toPickerDate('2026-03-29', 'date') as Date, 'date')).toBe('2026-03-29');
    expect(fromPickerDate(toPickerDate('2026-10-25T03:30', 'datetime') as Date, 'datetime')).toBe('2026-10-25T03:30');
  });
  it('reads no unreadable value (the domain names the problem, nothing is clamped)', () => {
    expect(toPickerDate('2026-02-30', 'date')).toBeNull();
    expect(toPickerDate('nu-e-data', 'date')).toBeNull();
    expect(toPickerDate('2026-12-10T24:00', 'datetime')).toBeNull();
    expect(toPickerDate('2026-12-10', 'datetime')).toBeNull();
  });
  it('shows the value in ro-RO', () => {
    expect(dateFieldText('2026-12-07', 'date')).toBe(formatCivilDate('2026-12-07' as CivilDate, 'long'));
    expect(dateFieldText('2026-12-07T18:30', 'datetime')).toBe('07.12.2026, 18:30');
    expect(dateFieldText('', 'date')).toBeNull();
  });
});

describe('DateField on iOS', () => {
  it('names itself with its label, the ro-RO value and a hint', async () => {
    await show(<Harness start="2026-12-07" />);
    expect(field().props.accessibilityValue).toEqual({ text: formatCivilDate('2026-12-07' as CivilDate, 'long') });
    expect(field().props.accessibilityHint).toBe(t('datePicker.hint'));
    expect(screen.getByText(formatCivilDate('2026-12-07' as CivilDate, 'long'))).toBeTruthy();
  });
  it('shows the pick prompt while empty and opens on the initial day', async () => {
    await show(<Harness start="" />);
    expect(screen.getByText(t('date.pick'))).toBeTruthy();
    await fireEvent.press(field());
    const picker = await screen.findByTestId('date-time-picker');
    expect(fromPickerDate(picker.props.value as Date, 'date')).toBe('2026-12-18');
    expect(picker.props.mode).toBe('date');
    expect(picker.props.locale).toBe('ro-RO');
  });
  it('gives the picked day as YYYY-MM-DD after Gata', async () => {
    const onValue = jest.fn();
    await show(<Harness start="2026-12-07" onValue={onValue} />);
    await fireEvent.press(field());
    await fireEvent(screen.getByTestId('date-time-picker'), 'change', set, new Date(2026, 11, 24, 12));
    expect(onValue).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: t('datePicker.done') }));
    expect(onValue).toHaveBeenCalledWith('2026-12-24');
    expect(screen.queryByTestId('date-time-picker')).toBeNull();
    expect(screen.getByText(formatCivilDate('2026-12-24' as CivilDate, 'long'))).toBeTruthy();
  });
  it('keeps the value when cancelled', async () => {
    const onValue = jest.fn();
    await show(<Harness start="2026-12-07" onValue={onValue} />);
    await fireEvent.press(field());
    await fireEvent(screen.getByTestId('date-time-picker'), 'change', set, new Date(2026, 11, 24, 12));
    await fireEvent.press(screen.getByRole('button', { name: t('action.cancel') }));
    expect(onValue).not.toHaveBeenCalled();
    expect(screen.queryByTestId('date-time-picker')).toBeNull();
    expect(screen.getByText(formatCivilDate('2026-12-07' as CivilDate, 'long'))).toBeTruthy();
  });
  it('gives a date and time as YYYY-MM-DDTHH:MM', async () => {
    const onValue = jest.fn();
    await show(<Harness start="2026-12-07T18:30" mode="datetime" onValue={onValue} />);
    await fireEvent.press(field());
    expect(screen.getByTestId('date-time-picker').props.mode).toBe('datetime');
    await fireEvent(screen.getByTestId('date-time-picker'), 'change', set, new Date(2026, 11, 8, 6, 5));
    await fireEvent.press(screen.getByRole('button', { name: t('datePicker.done') }));
    expect(onValue).toHaveBeenCalledWith('2026-12-08T06:05');
  });
  it('does not open while disabled and shows the error it is given', async () => {
    await show(
      <DateField label={LABEL} value="" initial="2026-12-18" onChange={jest.fn()} disabled errorText="Greșit" />,
    );
    await fireEvent.press(field());
    expect(screen.queryByTestId('date-time-picker')).toBeNull();
    expect(screen.getByText('Greșit')).toBeTruthy();
  });
});

describe('DateField on Android', () => {
  beforeEach(() => jest.replaceProperty(Platform, 'OS', 'android'));
  afterEach(() => jest.restoreAllMocks());

  it('opens the system date dialog with Romanian buttons and gives the picked day', async () => {
    const onValue = jest.fn();
    await show(<Harness start="2026-12-07" onValue={onValue} />);
    await fireEvent.press(field());
    expect(androidOpen).toHaveBeenCalledTimes(1);
    const options = androidOpen.mock.calls[0]?.[0];
    expect(options.mode).toBe('date');
    expect(options.positiveButton).toEqual({ label: t('datePicker.done') });
    expect(options.negativeButton).toEqual({ label: t('action.cancel') });
    expect(fromPickerDate(options.value as Date, 'date')).toBe('2026-12-07');
    await act(async () => options.onChange(set, new Date(2026, 0, 2, 12)));
    expect(onValue).toHaveBeenCalledWith('2026-01-02');
  });
  it('keeps the value when the dialog is dismissed', async () => {
    const onValue = jest.fn();
    await show(<Harness start="2026-12-07" onValue={onValue} />);
    await fireEvent.press(field());
    await act(async () => androidOpen.mock.calls[0]?.[0].onChange({ type: 'dismissed' }, undefined));
    expect(onValue).not.toHaveBeenCalled();
  });
  it('asks the day, then the time, for a date and time', async () => {
    const onValue = jest.fn();
    await show(<Harness start="2026-12-07T18:30" mode="datetime" onValue={onValue} />);
    await fireEvent.press(field());
    await act(async () => androidOpen.mock.calls[0]?.[0].onChange(set, new Date(2026, 11, 8, 18, 30)));
    expect(onValue).not.toHaveBeenCalled();
    const time = androidOpen.mock.calls[1]?.[0];
    expect(time.mode).toBe('time');
    expect(time.is24Hour).toBe(true);
    await act(async () => time.onChange(set, new Date(2026, 11, 8, 7, 45)));
    expect(onValue).toHaveBeenCalledWith('2026-12-08T07:45');
  });
});
