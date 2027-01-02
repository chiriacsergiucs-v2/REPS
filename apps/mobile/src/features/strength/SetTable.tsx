// The set table of the active workout as drawn (Antrenament, ADR-062): Seria, Anterior, Greutate × Rep. and Stare, one
// line per saved or planned set. The state is a mark with its words for a screen reader, never colour alone.
import { t } from '@reps/i18n';
import { AppText, CHECK_MARK, DOT_MARK, useTheme } from '@reps/ui-native';
import type { ReactNode } from 'react';
import { View } from 'react-native';

// Narrow fixed columns: the load keeps the rest, which is little on a 375 pt phone with every column and the menu shown.
const NUMBER = 36;
const PREVIOUS = 72;
const STATE = 32;
const REPS = 40;
const PLANNED_MARK = '○';

const MARKS = { saved: CHECK_MARK, current: DOT_MARK, planned: PLANNED_MARK } as const;

export type SetState = keyof typeof MARKS;

export function SetHeader({ previous }: { previous: boolean }) {
  const theme = useTheme();
  const cell = (text: string, style: object) => (
    <View style={style}>
      <AppText variant="caption" color="muted" weight="700">
        {text}
      </AppText>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', gap: theme.spacing.space1 }}>
      {cell(t('active.table.set'), { width: NUMBER })}
      {previous ? cell(t('active.table.previous'), { width: PREVIOUS }) : null}
      {cell(t('active.table.load'), { flex: 1 })}
      {cell(t('active.table.reps'), { width: REPS })}
      {cell(t('active.table.state'), {})}
    </View>
  );
}

export function SetLine(props: {
  number: number;
  /** The value of that set last time, with the words a screen reader hears; `null` hides the column (F-057 off). */
  previous: { value: string; label: string } | null;
  load: string;
  reps: string;
  /** What a screen reader hears for a planned set. */
  label?: string;
  note?: string;
  state: SetState;
  menu?: ReactNode;
}) {
  const theme = useTheme();
  const { number, previous, load, reps, label, note, state, menu } = props;
  const planned = state === 'planned';
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.space1,
        borderRadius: theme.radius.md,
        backgroundColor: state === 'current' ? `${theme.colors.brand}1f` : 'transparent',
      }}
    >
      <View style={{ width: NUMBER }}>
        <AppText weight="700">{String(number)}</AppText>
      </View>
      {previous === null ? null : (
        <View style={{ width: PREVIOUS }}>
          <AppText variant="caption" color="muted" accessibilityLabel={previous.label}>
            {previous.value}
          </AppText>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <AppText
          color={planned ? 'muted' : 'ink'}
          weight={planned ? '400' : '700'}
          {...(label ? { accessibilityLabel: label } : {})}
        >
          {load}
        </AppText>
        {note ? (
          <AppText variant="caption" color="muted">
            {note}
          </AppText>
        ) : null}
      </View>
      <View style={{ width: REPS }}>
        <AppText color={planned ? 'muted' : 'ink'}>{reps}</AppText>
      </View>
      <View style={{ width: STATE, alignItems: 'center' }}>
        <AppText color={planned ? 'muted' : 'brand'} accessibilityLabel={t(`active.state.${state}`)}>
          {MARKS[state]}
        </AppText>
      </View>
      {menu}
    </View>
  );
}
