// The native date field (Question 763; Tasks 745, 741, 708): a labelled button that shows the chosen date in ro-RO and opens
// the system picker of @react-native-community/datetimepicker. It produces the same text the screens typed before, so every
// domain call and every typed error stays as it was: 'YYYY-MM-DD' for a date and 'YYYY-MM-DDTHH:MM' (a wall-clock time,
// no zone) for a date and time. The field never checks or clamps a value (QG-15): range rules (start ≤ end, the repeat
// limit, the source day) stay in the domain and their errors come in through `errorText`. Android opens the system
// dialog (date, then time for a date and time); iOS shows the inline calendar in a sheet with Gata and Anulează. A
// cancel keeps the value. Visible text comes through t() (QG-07).
import DateTimePicker, {
  DateTimePickerAndroid,
  type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { formatCivilDate, LOCALE, t } from '@reps/i18n';
import { parseCivilDate } from '@reps/shared/time';
import { AppText, Button, ErrorCaption, Surface, useTheme, MIN_TARGET } from '@reps/ui-native';
import { useContext, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';

export type DateFieldMode = 'date' | 'datetime' | 'time';

export type DateFieldProps = {
  /** Already translated label; it is also the accessibility label. */
  label: string;
  /** 'YYYY-MM-DD' (date), 'HH:MM' (time) or 'YYYY-MM-DDTHH:MM' (datetime); empty or unreadable shows the pick prompt. */
  value: string;
  onChange: (value: string) => void;
  /** Where the picker opens when `value` is empty or unreadable, in the same format (usually today). */
  initial: string;
  mode?: DateFieldMode;
  disabled?: boolean;
  /** Already translated error text from the domain check; shown under the field when set. */
  errorText?: string;
};

const DATE_TIME = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})$/;
const pad = (n: number, width = 2) => String(n).padStart(width, '0');

/** The wall-clock fields of a value, or null when it is not a real date (and, for datetime, a real time). */
function fieldsOf(value: string, mode: DateFieldMode): [number, number, number, number, number] | null {
  const text = value.trim();
  let date = text;
  let hour = 0;
  let minute = 0;
  if (mode === 'time') {
    const m = /^(\d{2}):(\d{2})$/.exec(text);
    if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
    return [2000, 1, 1, Number(m[1]), Number(m[2])];
  }
  if (mode === 'datetime') {
    const m = DATE_TIME.exec(text);
    if (!m) return null;
    date = m[1] as string;
    hour = Number(m[2]);
    minute = Number(m[3]);
    if (hour > 23 || minute > 59) return null;
  }
  if (!parseCivilDate(date).ok) return null;
  const [y, mo, d] = date.split('-').map(Number) as [number, number, number];
  return [y, mo, d, hour, minute];
}

/** The picker's Date for a value: the same wall-clock fields in the device's calendar, so no zone shifts the day. */
export function toPickerDate(value: string, mode: DateFieldMode): Date | null {
  const f = fieldsOf(value, mode);
  return f ? new Date(f[0], f[1] - 1, f[2], mode === 'date' ? 12 : f[3], f[4]) : null;
}

/** The value for the picker's Date: its wall-clock fields in the device's calendar. */
export function fromPickerDate(date: Date, mode: DateFieldMode): string {
  const time = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
  if (mode === 'time') return time;
  const day = `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  return mode === 'date' ? day : `${day}T${time}`;
}

/** The value as ro-RO text ("7 decembrie 2026", "07.12.2026, 18:30"), or null when it is unreadable. */
export function dateFieldText(value: string, mode: DateFieldMode): string | null {
  const f = fieldsOf(value, mode);
  if (!f) return null;
  if (mode === 'time') return `${pad(f[3])}:${pad(f[4])}`;
  const day = `${pad(f[0], 4)}-${pad(f[1])}-${pad(f[2])}`;
  if (mode === 'date') return formatCivilDate(day as Parameters<typeof formatCivilDate>[0], 'long');
  return new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', dateStyle: 'short', timeStyle: 'short' }).format(
    new Date(Date.UTC(f[0], f[1] - 1, f[2], f[3], f[4])),
  );
}

/** The width the iOS inline calendar needs; a narrower one loses its last column. */
const CALENDAR_WIDTH = 320;
/** Wider than the card on any iPhone that does not unfold; on a wider window the card stays centred. */
const CARD_MAX_WIDTH = 400;

export function DateField({
  label,
  value,
  onChange,
  initial,
  mode = 'date',
  disabled = false,
  errorText,
}: DateFieldProps) {
  const theme = useTheme();
  const insets = useContext(SafeAreaInsetsContext);
  const { width } = useWindowDimensions();
  // The side padding gives way where the calendar would be cut, as on the outer display of an iPhone Duo (Task 1056).
  const cardRoom = width - (insets?.left ?? 0) - (insets?.right ?? 0);
  const calendarCard = CALENDAR_WIDTH + 2 * (theme.spacing.space4 + 1);
  const side = Math.min(theme.spacing.space6, Math.max(0, (cardRoom - calendarCard) / 2));
  // The date shown in the iOS sheet while the person scrolls; null while the sheet is closed.
  const [draft, setDraft] = useState<Date | null>(null);
  const shown = dateFieldText(value, mode);
  const prompt = mode === 'date' ? t('date.pick') : mode === 'datetime' ? t('datePicker.pickDateTime') : label;
  const buttons = { positiveButton: { label: t('datePicker.done') }, negativeButton: { label: t('action.cancel') } };

  const open = () => {
    const start = toPickerDate(value, mode) ?? toPickerDate(initial, mode) ?? new Date(2000, 0, 1, 12);
    if (Platform.OS !== 'android') return setDraft(start);
    if (mode === 'time') {
      return DateTimePickerAndroid.open({
        value: start,
        mode: 'time',
        is24Hour: true,
        ...buttons,
        onChange: (event: DateTimePickerEvent, time?: Date) => {
          if (event.type === 'set' && time) onChange(fromPickerDate(time, 'time'));
        },
      });
    }
    DateTimePickerAndroid.open({
      value: start,
      mode: 'date',
      ...buttons,
      onChange: (event: DateTimePickerEvent, picked?: Date) => {
        if (event.type !== 'set' || !picked) return;
        if (mode === 'date') return onChange(fromPickerDate(picked, 'date'));
        DateTimePickerAndroid.open({
          value: picked,
          mode: 'time',
          is24Hour: true,
          ...buttons,
          onChange: (timeEvent: DateTimePickerEvent, time?: Date) => {
            if (timeEvent.type === 'set' && time) onChange(fromPickerDate(time, 'datetime'));
          },
        });
      },
    });
  };

  const done = () => {
    if (draft) onChange(fromPickerDate(draft, mode));
    setDraft(null);
  };

  return (
    <View style={{ gap: theme.spacing.space1 }}>
      <AppText>{label}</AppText>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: shown ?? prompt }}
        accessibilityHint={errorText ?? t('datePicker.hint')}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={open}
        style={({ pressed }) => ({
          minHeight: MIN_TARGET,
          justifyContent: 'center',
          paddingVertical: theme.spacing.space2,
          paddingHorizontal: theme.spacing.space4,
          borderRadius: theme.radius.md,
          borderWidth: 1,
          borderColor: errorText ? theme.colors.error : theme.colors.controlBorder,
          backgroundColor: theme.colors.surface200,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        })}
      >
        <AppText color={shown ? 'ink' : 'muted'}>{shown ?? prompt}</AppText>
      </Pressable>
      {errorText ? <ErrorCaption text={errorText} /> : null}
      {draft ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setDraft(null)}>
          <View
            style={{
              flex: 1,
              justifyContent: 'center',
              paddingTop: theme.spacing.space6 + (insets?.top ?? 0),
              paddingBottom: theme.spacing.space6 + (insets?.bottom ?? 0),
              paddingLeft: side + (insets?.left ?? 0),
              paddingRight: side + (insets?.right ?? 0),
              backgroundColor: theme.colors.surface100,
            }}
          >
            <View
              accessibilityViewIsModal
              onAccessibilityEscape={() => setDraft(null)}
              style={{ maxHeight: '100%', width: '100%', maxWidth: CARD_MAX_WIDTH, alignSelf: 'center' }}
            >
              <Surface style={{ flexShrink: 1 }}>
                <ScrollView
                  style={{ flexGrow: 0 }}
                  contentContainerStyle={{ gap: theme.spacing.space4, padding: theme.spacing.space4 }}
                >
                  <AppText accessibilityRole="header">{label}</AppText>
                  <DateTimePicker
                    value={draft}
                    mode={mode}
                    display="inline"
                    locale={LOCALE}
                    themeVariant={theme.scheme}
                    accentColor={theme.colors.focus}
                    onChange={(_event: DateTimePickerEvent, picked?: Date) => {
                      if (picked) setDraft(picked);
                    }}
                  />
                  <Button label={t('datePicker.done')} onPress={done} />
                  <Button label={t('action.cancel')} variant="secondary" onPress={() => setDraft(null)} />
                </ScrollView>
              </Surface>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
