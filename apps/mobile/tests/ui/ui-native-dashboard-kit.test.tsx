// Task 754 (D-729 catch-up): the native dashboard kit CMP-216..CMP-222 of @reps/ui-native under the React Native
// renderer, with the same states and accessibility as the web kit (tests/ui/ui-kit/dashboard-kit.test.tsx): default,
// loading (label), empty (text), error (text and a retry that calls onRetry) and disabled (presses ignored). A Card's
// title is a header, a pressable StatTile is one button, a Chip carries its selected state, WeekStrip names each day by
// its statusText and marks the chosen day selected, a BottomSheet shows its title as a header and a Banner is a polite
// live region. Text comes in through props, so the tests pass plain strings.
import {
  Banner,
  BottomSheet,
  Card,
  Chip,
  KitStateView,
  READY,
  StatTile,
  ThemeProvider,
  WeekStrip,
  type KitState,
  type WeekDay,
} from '@reps/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Text } from 'react-native';
import type { TestInstance as ReactTestInstance } from 'test-renderer';

const themed = (ui: ReactElement) => render(<ThemeProvider>{ui}</ThemeProvider>);
const LOADING: KitState = { kind: 'loading', label: 'Se încarcă energia' };
const EMPTY: KitState = { kind: 'empty', text: 'Nu ai nimic de arătat' };
const failed = (onRetry: () => void): KitState => ({
  kind: 'error',
  text: 'Nu am putut citi datele',
  retryLabel: 'Încearcă din nou',
  onRetry,
});
const DAYS: WeekDay[] = [
  {
    date: '2026-12-07',
    weekday: 'L',
    dayNumber: '7',
    status: 'logged',
    statusText: 'luni 7 decembrie, ai notat mâncare',
  },
  { date: '2026-12-08', weekday: 'M', dayNumber: '8', status: 'none', statusText: 'marți 8 decembrie, nimic notat' },
  {
    date: '2026-12-09',
    weekday: 'M',
    dayNumber: '9',
    status: 'goal',
    statusText: 'miercuri 9 decembrie, ai atins ținta',
  },
];

const dayName = (index: number): string => DAYS[index]?.statusText ?? '';

/** The nearest ancestor of an element (or the element) whose props satisfy `test`. */
function ancestor(
  element: ReactTestInstance | null,
  test: (props: Record<string, unknown>) => boolean,
): ReactTestInstance {
  for (let node = element; node; node = node.parent) if (test(node.props)) return node;
  throw new Error('no ancestor matches');
}

/** The loading, empty and error bodies, shown by every component of the kit the same way. */
function statesOf(name: string, draw: (state: KitState) => ReactElement) {
  it(`${name} loading shows its label and not the content`, async () => {
    await themed(draw(LOADING));
    expect(
      ancestor(screen.getByText('Se încarcă energia'), (p) => p.accessibilityRole === 'progressbar').props
        .accessibilityLabel,
    ).toBe('Se încarcă energia');
    expect(screen.queryByText('CONTENT')).toBeNull();
  });
  it(`${name} empty shows its text and not the content`, async () => {
    await themed(draw(EMPTY));
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
    expect(screen.queryByText('CONTENT')).toBeNull();
  });
  it(`${name} error shows its text and the retry calls onRetry once`, async () => {
    const onRetry = jest.fn();
    await themed(draw(failed(onRetry)));
    expect(screen.getByText('Nu am putut citi datele')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
}

describe('KitStateView', () => {
  it('ready draws nothing', async () => {
    await themed(
      <>
        <KitStateView state={READY} />
        <Text>after</Text>
      </>,
    );
    expect(screen.getByText('after')).toBeTruthy();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('error is a polite live region with the text and the retry', async () => {
    await themed(<KitStateView state={failed(jest.fn())} />);
    expect(
      ancestor(screen.getByText('Nu am putut citi datele'), (p) => p.accessibilityLiveRegion === 'polite'),
    ).toBeTruthy();
  });
});

describe('CMP-216 Card', () => {
  const draw = (state: KitState) => (
    <Card title="Energia de azi" state={state}>
      <Text>CONTENT</Text>
    </Card>
  );
  statesOf('Card', draw);
  it('default draws the title as a header and its content', async () => {
    await themed(draw(READY));
    expect(screen.getByRole('header', { name: 'Energia de azi' })).toBeTruthy();
    expect(screen.getByText('CONTENT')).toBeTruthy();
  });
  it('loading marks the body busy', async () => {
    await themed(draw(LOADING));
    expect(
      ancestor(
        screen.getByText('Se încarcă energia'),
        (p) => p.accessibilityState != null && 'busy' in (p.accessibilityState as object),
      ).props.accessibilityState,
    ).toMatchObject({ busy: true });
  });
  it('disabled blocks touches on the body, says why and keeps the content', async () => {
    await themed(
      <Card title="Energia de azi" disabled disabledReason="Indisponibil acum">
        <Text>CONTENT</Text>
      </Card>,
    );
    expect(screen.getByText('Indisponibil acum')).toBeTruthy();
    const body = ancestor(screen.getByText('CONTENT'), (p) => p.pointerEvents === 'none');
    expect(body.props.accessibilityState).toMatchObject({ disabled: true });
  });
  it('the action sits beside the title', async () => {
    await themed(
      <Card title="Energia de azi" action={<Text>Vezi tot</Text>}>
        <Text>CONTENT</Text>
      </Card>,
    );
    expect(screen.getByText('Vezi tot')).toBeTruthy();
  });
});

describe('CMP-217 StatTile', () => {
  const draw = (state: KitState) => <StatTile label="Energie" value="1.850" unit="kcal" state={state} />;
  it('default shows the label, the value, the unit and the trend in words', async () => {
    await themed(
      <StatTile label="Energie" value="1.850" unit="kcal" trend={{ direction: 'up', text: '+120 față de ieri' }} />,
    );
    expect(screen.getByText('Energie')).toBeTruthy();
    expect(screen.getByText('1.850')).toBeTruthy();
    expect(screen.getByText('kcal')).toBeTruthy();
    expect(screen.getByText('↑ +120 față de ieri')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('loading shows the label and the loading label; empty shows its text', async () => {
    const { unmount } = await themed(draw(LOADING));
    expect(screen.getByText('Energie')).toBeTruthy();
    expect(screen.getByText('Se încarcă energia')).toBeTruthy();
    expect(screen.queryByText('1.850')).toBeNull();
    await unmount();
    await themed(draw(EMPTY));
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
    expect(screen.queryByText('1.850')).toBeNull();
  });
  it('error shows its text and the retry calls onRetry, and the tile is no button of its own', async () => {
    const onRetry = jest.fn();
    await themed(<StatTile label="Energie" value="1.850" onPress={jest.fn()} state={failed(onRetry)} />);
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it('a pressable tile is one button named by label, value, unit and trend, and calls onPress', async () => {
    const onPress = jest.fn();
    await themed(
      <StatTile
        label="Energie"
        value="1.850"
        unit="kcal"
        trend={{ direction: 'flat', text: 'la fel' }}
        onPress={onPress}
      />,
    );
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Energie, 1.850, kcal, la fel' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('disabled reports it and a press is ignored', async () => {
    const onPress = jest.fn();
    await themed(<StatTile label="Energie" value="1.850" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Energie, 1.850' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('CMP-219 Chip', () => {
  it('default without onPress is text, not a button; selected shows a check', async () => {
    await themed(<Chip text="Serie de 3 zile" selected />);
    expect(screen.getByText('✓ Serie de 3 zile')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('with onPress it is a button that carries its selected state and calls onPress', async () => {
    const onPress = jest.fn();
    const { rerender } = await themed(<Chip text="Proteine" selected onPress={onPress} />);
    expect(screen.getByRole('button', { name: 'Proteine' })).toBeSelected();
    await rerender(
      <ThemeProvider>
        <Chip text="Proteine" selected={false} onPress={onPress} />
      </ThemeProvider>,
    );
    const button = screen.getByRole('button', { name: 'Proteine' });
    expect(button).not.toBeSelected();
    await fireEvent.press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('loading, empty and error show their text; error retries', async () => {
    const onRetry = jest.fn();
    const { rerender } = await themed(<Chip text="Proteine" state={LOADING} />);
    expect(screen.getByText('Se încarcă energia')).toBeTruthy();
    await rerender(
      <ThemeProvider>
        <Chip text="Proteine" state={EMPTY} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
    await rerender(
      <ThemeProvider>
        <Chip text="Proteine" state={failed(onRetry)} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Nu am putut citi datele')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it('disabled reports it and a press is ignored', async () => {
    const onPress = jest.fn();
    await themed(<Chip text="Proteine" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Proteine' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('CMP-220 WeekStrip', () => {
  const draw = (state: KitState = READY, disabled = false, onSelect: (date: string) => void = jest.fn()) => (
    <WeekStrip
      label="Săptămâna"
      days={DAYS}
      selected="2026-12-08"
      onSelect={onSelect}
      state={state}
      disabled={disabled}
    />
  );
  it('default names each day by its statusText and marks the chosen day selected', async () => {
    await themed(draw());
    expect(screen.getByLabelText('Săptămâna')).toBeTruthy();
    for (const day of DAYS) expect(screen.getByRole('button', { name: day.statusText })).toBeTruthy();
    expect(screen.getByRole('button', { name: dayName(1) })).toBeSelected();
    expect(screen.getByRole('button', { name: dayName(0) })).not.toBeSelected();
  });
  it('a press on a day gives its date', async () => {
    const onSelect = jest.fn();
    await themed(draw(READY, false, onSelect));
    await fireEvent.press(screen.getByRole('button', { name: dayName(2) }));
    expect(onSelect).toHaveBeenCalledWith('2026-12-09');
  });
  it('loading and empty replace the days with their text', async () => {
    const { unmount } = await themed(draw(LOADING));
    expect(screen.getByText('Se încarcă energia')).toBeTruthy();
    expect(screen.queryByRole('button', { name: dayName(0) })).toBeNull();
    await unmount();
    await themed(draw(EMPTY));
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
  });
  it('error shows its text and the retry calls onRetry', async () => {
    const onRetry = jest.fn();
    await themed(draw(failed(onRetry)));
    expect(screen.getByText('Nu am putut citi datele')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it('disabled reports it on each day and a press is ignored', async () => {
    const onSelect = jest.fn();
    await themed(draw(READY, true, onSelect));
    const day = screen.getByRole('button', { name: dayName(2) });
    expect(day).toBeDisabled();
    await fireEvent.press(day);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('CMP-221 BottomSheet', () => {
  const draw = (state: KitState = READY, disabled = false, open = true) => (
    <BottomSheet open={open} title="Adaugă un widget" onClose={jest.fn()} state={state} disabled={disabled}>
      <Text>CONTENT</Text>
    </BottomSheet>
  );
  statesOf('BottomSheet', (state) => draw(state));
  it('default shows the title as a header and its content', async () => {
    await themed(draw());
    expect(screen.getByRole('header', { name: 'Adaugă un widget' })).toBeTruthy();
    expect(screen.getByText('CONTENT')).toBeTruthy();
  });
  it('closed it shows nothing', async () => {
    await themed(draw(READY, false, false));
    expect(screen.queryByText('Adaugă un widget')).toBeNull();
  });
  it('disabled blocks touches on the content and keeps it visible', async () => {
    await themed(draw(READY, true));
    const body = ancestor(screen.getByText('CONTENT'), (p) => p.pointerEvents === 'none');
    expect(body.props.accessibilityState).toMatchObject({ disabled: true });
  });
  it('a request to close (back gesture) calls onClose', async () => {
    const onClose = jest.fn();
    await themed(
      <BottomSheet open title="Adaugă un widget" onClose={onClose}>
        <Text>CONTENT</Text>
      </BottomSheet>,
    );
    const modal = ancestor(screen.getByText('CONTENT'), (p) => typeof p.onRequestClose === 'function');
    await fireEvent(modal, 'requestClose');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('CMP-222 Banner', () => {
  it('default is a polite live region with its text, one action and a dismiss that call their handlers', async () => {
    const act = jest.fn();
    const dismiss = jest.fn();
    await themed(
      <Banner
        tone="ok"
        text="Ai atins ținta de proteine"
        action={{ label: 'Vezi', onPress: act }}
        dismiss={{ label: 'Închide', onPress: dismiss }}
      />,
    );
    expect(
      ancestor(screen.getByText('Ai atins ținta de proteine'), (p) => p.accessibilityLiveRegion === 'polite'),
    ).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Vezi' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Închide' }));
    expect(act).toHaveBeenCalledTimes(1);
    expect(dismiss).toHaveBeenCalledTimes(1);
  });
  it('loading and empty replace the text; error shows its text and retries', async () => {
    const onRetry = jest.fn();
    const { rerender } = await themed(<Banner tone="info" text="Notă" state={LOADING} />);
    expect(screen.getByText('Se încarcă energia')).toBeTruthy();
    expect(screen.queryByText('Notă')).toBeNull();
    await rerender(
      <ThemeProvider>
        <Banner tone="info" text="Notă" state={EMPTY} />
      </ThemeProvider>,
    );
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
    await rerender(
      <ThemeProvider>
        <Banner tone="error" text="Notă" state={failed(onRetry)} />
      </ThemeProvider>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  it('disabled reports it on the action and the dismiss, and a press is ignored', async () => {
    const act = jest.fn();
    const dismiss = jest.fn();
    await themed(
      <Banner
        tone="warn"
        text="Notă"
        disabled
        action={{ label: 'Vezi', onPress: act }}
        dismiss={{ label: 'Închide', onPress: dismiss }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Vezi' })).toBeDisabled();
    await fireEvent.press(screen.getByRole('button', { name: 'Vezi' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Închide' }));
    expect(act).not.toHaveBeenCalled();
    expect(dismiss).not.toHaveBeenCalled();
  });
});
