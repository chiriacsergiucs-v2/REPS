// Task 919 (planning/test-gaps.md): the kit components with no test (Icon, IconButton, TextButton, BackControl, Stepper,
// List, ProgressRing, Ambient): name, role and state of every control, and one card with the rows' keys for a list.
import { themes, type ThemeId } from '@reps/tokens';
import { ICON_PATHS } from '@reps/tokens/icons';
import {
  Ambient,
  BackControl,
  Icon,
  IconButton,
  List,
  ListRow,
  ProgressRing,
  Stepper,
  TextButton,
  ThemeProvider,
} from '@reps/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState, type ReactElement } from 'react';
import { StyleSheet, Text } from 'react-native';
import type { TestInstance } from 'test-renderer';

const themed = (ui: ReactElement, themeId: ThemeId = 'dark-solid') =>
  render(<ThemeProvider themeId={themeId}>{ui}</ThemeProvider>);
const flat = (node: TestInstance) =>
  (StyleSheet.flatten(node.props.style as never) ?? {}) as Record<string, unknown>;
const paths = (d: string) => screen.container.queryAll((node) => node.props.d === d);
const hidden = () =>
  screen.container.queryAll((node) => node.props.importantForAccessibility === 'no-hide-descendants');

describe('Icon', () => {
  it('draws the path of its name and is hidden from screen readers', async () => {
    await themed(<Icon name="trash" color="#ff0000" />);
    expect(paths(ICON_PATHS.trash)).toHaveLength(1);
    expect(hidden()[0]?.props.accessibilityElementsHidden).toBe(true);
  });
});

describe('IconButton', () => {
  it('is a button named by its label that presses, with the icon drawn', async () => {
    const onPress = jest.fn();
    await themed(<IconButton icon="pencil" label="Modifică" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Modifică' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(paths(ICON_PATHS.pencil)).toHaveLength(1);
  });
  it('disabled reports it and ignores a press; selected is carried', async () => {
    const onPress = jest.fn();
    await themed(
      <>
        <IconButton icon="trash" label="Șterge" variant="danger" disabled onPress={onPress} />
        <IconButton icon="check" label="Ales" selected onPress={jest.fn()} />
      </>,
    );
    const button = screen.getByRole('button', { name: 'Șterge' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Ales' })).toBeSelected();
  });
});

describe('TextButton and BackControl', () => {
  it('TextButton is named by its label or by accessibilityLabel and presses', async () => {
    const first = jest.fn();
    const second = jest.fn();
    await themed(
      <>
        <TextButton label="Vezi ziua" onPress={first} />
        <TextButton label="Deschide" accessibilityLabel="Deschide: nota" onPress={second} />
      </>,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Vezi ziua' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Deschide: nota' }));
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });
  it('a disabled TextButton reports it and ignores a press', async () => {
    const onPress = jest.fn();
    await themed(<TextButton label="Anulează" disabled onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Anulează' });
    expect(button).toBeDisabled();
    await fireEvent.press(button);
    expect(onPress).not.toHaveBeenCalled();
  });
  it('BackControl is a button with its label and a chevron', async () => {
    const onPress = jest.fn();
    await themed(<BackControl label="Înapoi" onPress={onPress} />);
    expect(paths(ICON_PATHS['chevron-left'])).toHaveLength(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Înapoi' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('Stepper', () => {
  it('has a named previous and next around a polite live value', async () => {
    const onPrevious = jest.fn();
    const onNext = jest.fn();
    await themed(
      <Stepper
        header
        value="8 decembrie"
        previousLabel="Ziua anterioară"
        nextLabel="Ziua următoare"
        onPrevious={onPrevious}
        onNext={onNext}
      />,
    );
    expect(screen.getByRole('header', { name: '8 decembrie' })).toBeTruthy();
    expect(screen.getByText('8 decembrie').props.accessibilityLiveRegion).toBe('polite');
    await fireEvent.press(screen.getByRole('button', { name: 'Ziua anterioară' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Ziua următoare' }));
    expect(onPrevious).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });
  it('a disabled side reports it and ignores a press; without header the value is no header', async () => {
    const onNext = jest.fn();
    await themed(
      <Stepper
        value="decembrie"
        previousLabel="Înapoi"
        nextLabel="Înainte"
        nextDisabled
        onPrevious={jest.fn()}
        onNext={onNext}
      />,
    );
    expect(screen.queryByRole('header')).toBeNull();
    expect(screen.getByRole('button', { name: 'Înapoi' })).not.toBeDisabled();
    const next = screen.getByRole('button', { name: 'Înainte' });
    expect(next).toBeDisabled();
    await fireEvent.press(next);
    expect(onNext).not.toHaveBeenCalled();
  });
});

describe('List', () => {
  const cards = () =>
    screen.container.queryAll(
      (node) => flat(node).borderRadius === themes['dark-solid'].radius.lg && flat(node).borderWidth === 1,
    );
  it('holds its rows in one card', async () => {
    await themed(
      <List>
        <ListRow title="Unu" />
        <ListRow title="Doi" />
      </List>,
    );
    expect(cards()).toHaveLength(1);
  });
  it('plain draws no card of its own, and no rows draw nothing', async () => {
    const { rerender } = await themed(
      <List plain>
        <ListRow title="Unu" />
      </List>,
    );
    expect(cards()).toHaveLength(0);
    await rerender(
      <ThemeProvider themeId="dark-solid">
        <List>{null}</List>
      </ThemeProvider>,
    );
    expect(screen.container.children).toHaveLength(0);
  });
  it('keeps each row with its key when the order changes', async () => {
    function Row({ name }: { name: string }) {
      const [first] = useState(name);
      return <Text>{`${name}:${first}`}</Text>;
    }
    const list = (names: string[]) => (
      <ThemeProvider themeId="dark-solid">
        <List>
          {names.map((name) => (
            <Row key={name} name={name} />
          ))}
        </List>
      </ThemeProvider>
    );
    const { rerender } = await render(list(['a', 'b']));
    await rerender(list(['b', 'a']));
    expect(screen.getByText('a:a')).toBeTruthy();
    expect(screen.getByText('b:b')).toBeTruthy();
  });
});

describe('ProgressRing', () => {
  const circles = () => screen.container.queryAll((node) => node.props.r === 45);
  it('is hidden from screen readers and draws the reached share over the track', async () => {
    await themed(<ProgressRing fraction={0.25} />);
    expect(hidden().length).toBeGreaterThan(0);
    expect(circles()).toHaveLength(2);
    expect(Number(circles()[1]?.props.strokeDashoffset)).toBeCloseTo(2 * Math.PI * 45 * 0.75);
  });
  it.each([0, Number.NaN])('draws only the track for %s', async (fraction) => {
    await themed(<ProgressRing fraction={fraction} />);
    expect(circles()).toHaveLength(1);
  });
});

describe('Ambient', () => {
  it.each(['dark-glass', 'light-outline'] as const)('draws a decorative glow on %s', async (themeId) => {
    await themed(<Ambient />, themeId);
    expect(hidden().length).toBeGreaterThan(0);
    expect(screen.queryByRole('button')).toBeNull();
  });
  it('draws nothing on a solid surface or under Quiet Luxury', async () => {
    const { unmount } = await themed(<Ambient />, 'dark-solid');
    expect(screen.container.children).toHaveLength(0);
    await unmount();
    await render(
      <ThemeProvider themeId="dark-glass" design="quiet-luxury">
        <Ambient />
      </ThemeProvider>,
    );
    expect(screen.container.children).toHaveLength(0);
  });
});
