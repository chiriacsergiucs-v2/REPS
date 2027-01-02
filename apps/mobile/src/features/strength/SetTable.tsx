// The set table of the active workout as drawn (Antrenament, ADR-062): Seria, Anterior, Greutate × Rep. and Stare, one
// line per saved or planned set. The state is a mark with its words for a screen reader, never colour alone.
import { t } from '@reps/i18n';
import { AppText, CHECK_MARK, DOT_MARK, MIN_TARGET, useTheme } from '@reps/ui-native';
import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

// Narrow fixed columns: the load keeps the rest. The number column grows with the text, so "Seria" stays on one line.
const NUMBER = 36;
const PREVIOUS = 72;
const STATE = 34;
const REPS = 40;
const PLANNED_MARK = '○';

const MARKS = { saved: CHECK_MARK, current: DOT_MARK, planned: PLANNED_MARK } as const;

export type SetState = keyof typeof MARKS;

/** On a narrow phone or with larger text the previous value has no column: it goes under the load. */
function useColumns() {
  const { width, fontScale } = useWindowDimensions();
  return { number: NUMBER * Math.max(1, fontScale), stacked: width < 390 || fontScale > 1.1 };
}

/** Holds the place of the menu, one touch target wide, in a line without one, so its columns stay under those of the other lines. */
export function MenuSpace() {
  return <View style={{ width: MIN_TARGET }} />;
}

/** `menu`: the lines below end with a menu or its space. */
export function SetHeader({ previous, menu }: { previous: boolean; menu: boolean }) {
  const theme = useTheme();
  const columns = useColumns();
  const cell = (text: string, style: object) => (
    <View style={style}>
      <AppText variant="caption" color="muted" weight="700">
        {text}
      </AppText>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', gap: theme.spacing.space1 }}>
      {cell(t('active.table.set'), { width: columns.number })}
      {previous && !columns.stacked ? cell(t('active.table.previous'), { width: PREVIOUS }) : null}
      {cell(t('active.table.load'), { flex: 1 })}
      {cell(t('active.table.reps'), { width: REPS })}
      {cell(t('active.table.state'), { minWidth: menu ? STATE + theme.spacing.space1 + MIN_TARGET : STATE })}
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
  const columns = useColumns();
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
      <View style={{ width: columns.number }}>
        <AppText weight="700">{String(number)}</AppText>
      </View>
      {previous === null || columns.stacked ? null : (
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
        {previous && columns.stacked ? (
          <AppText variant="caption" color="muted">
            {previous.label}
          </AppText>
        ) : null}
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
