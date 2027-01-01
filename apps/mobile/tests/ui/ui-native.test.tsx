// Task 715 part B (D-729 catch-up for Tasks 705 and 707): the @reps/ui-native components, rendered with the Testing
// Library renderer. Text comes in through props, so the tests pass plain strings.
import {
  AppText,
  Button,
  ChromeInsets,
  ConfirmDialog,
  ListRow,
  Loading,
  OfflineBanner,
  Screen,
  StatusBanner,
  StatusBarStrip,
  TextField,
  ThemeProvider,
  ToggleRow,
  useTheme,
} from '@reps/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import type { TestInstance as ReactTestInstance } from 'test-renderer';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

const inset = { frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 20, left: 0, right: 0, bottom: 10 } };
/** The nearest ancestor of an element (or the element) whose props satisfy `test`: a View's own props are not reachable by role unless it is an accessible element. */
function ancestor(
  element: ReactTestInstance | null,
  test: (props: Record<string, unknown>) => boolean,
): ReactTestInstance {
  for (let node = element; node; node = node.parent) if (test(node.props)) return node;
  throw new Error('no ancestor matches');
}
const flat = (style: unknown): Record<string, unknown> =>
  Object.assign({}, ...[style].flat(Infinity).filter(Boolean)) as Record<string, unknown>;
const themed = (ui: ReactElement, themeId?: 'dark-glass' | 'dark-solid' | 'light-glass' | 'light-solid') =>
  render(<ThemeProvider {...(themeId ? { themeId } : {})}>{ui}</ThemeProvider>);

describe('ThemeProvider and useTheme', () => {
  function Probe() {
    const theme = useTheme();
    return <Text>{`${theme.id}|${theme.scheme}|${theme.glass}`}</Text>;
  }
  it('defaults to dark glass', async () => {
    await themed(<Probe />);
    expect(screen.getByText('dark-glass|dark|true')).toBeTruthy();
  });
  it('gives the chosen theme to the components below', async () => {
    await themed(<Probe />, 'light-solid');
    expect(screen.getByText('light-solid|light|false')).toBeTruthy();
  });
});

describe('AppText', () => {
  it('draws headings in Plus Jakarta Sans and text in Inter', async () => {
    await themed(
      <>
        <AppText variant="title">Titlu</AppText>
        <AppText>Text</AppText>
      </>,
    );
    expect(screen.getByText('Titlu').props.style).toMatchObject({ fontFamily: 'Plus Jakarta Sans' });
    expect(screen.getByText('Text').props.style).toMatchObject({ fontFamily: 'Inter' });
  });

  it('draws the type scale style and the token colour of the theme', async () => {
    await themed(
      <AppText variant="title" color="muted">
        Titlu
      </AppText>,
      'dark-solid',
    );
    const style = screen.getByText('Titlu').props.style;
    expect(style).toMatchObject({ color: '#b9bdd0', fontSize: 30, lineHeight: 34 });
  });
});

describe('Button', () => {
  it('presses, and names itself for a screen reader', async () => {
    const onPress = jest.fn();
    await themed(<Button label="Salvează" onPress={onPress} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvează' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  it('does not press when disabled', async () => {
    const onPress = jest.fn();
    await themed(<Button label="Salvează" onPress={onPress} disabled />);
    await fireEvent.press(screen.getByRole('button', { name: 'Salvează' }));
    expect(onPress).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Salvează' })).toBeDisabled();
  });
  it('the danger button uses the ink text (the accent stays on its hairline, Task 818)', async () => {
    await themed(<Button label="Șterge" onPress={() => {}} variant="danger" />);
    expect(screen.getByText('Șterge').props.style).toMatchObject({ color: '#f4f4f8' });
  });
  it('the primary button uses the brand ink text', async () => {
    await themed(<Button label="Continuă" onPress={() => {}} />);
    expect(screen.getByText('Continuă').props.style).toMatchObject({ color: '#000000' });
  });
});

describe('TextField', () => {
  it('shows the label, passes typing on and shows the error text', async () => {
    const onChangeText = jest.fn();
    await themed(
      <TextField label="Adresa de e-mail" value="" onChangeText={onChangeText} errorText="Adresă invalidă" />,
    );
    await fireEvent.changeText(screen.getByLabelText('Adresa de e-mail'), 'a@b.ro');
    expect(onChangeText).toHaveBeenCalledWith('a@b.ro');
    expect(screen.getByText('Adresă invalidă')).toBeTruthy();
  });
  it('shows no error line without an error', async () => {
    await themed(<TextField label="Cod" value="1" onChangeText={() => {}} />);
    expect(screen.queryByText('Adresă invalidă')).toBeNull();
  });
});

describe('ListRow', () => {
  it('is a button with a second line and a trailing element when pressable', async () => {
    const onPress = jest.fn();
    await themed(<ListRow title="Antrenament" subtitle="Luni" onPress={onPress} trailing={<Text>3</Text>} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Antrenament, Luni' }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Luni')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });
  it('is not a button without onPress', async () => {
    await themed(<ListRow title="Antrenament" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByText('Antrenament')).toBeTruthy();
  });
});

describe('StatusBanner and OfflineBanner', () => {
  it('is an alert with the message', async () => {
    await themed(<StatusBanner message="Salvat" />);
    expect(ancestor(screen.getByText('Salvat'), (p) => p.accessibilityRole === 'alert')).toBeTruthy();
    expect(screen.getByText('Salvat')).toBeTruthy();
  });
  it('the error tone uses the error hairline', async () => {
    await themed(<StatusBanner message="Eroare" tone="error" />, 'dark-solid');
    expect(
      flat(ancestor(screen.getByText('Eroare'), (p) => 'borderColor' in flat(p.style)).props.style).borderColor,
    ).toBe('#ff6b87');
  });
  it('the offline banner shows the message it is given', async () => {
    await themed(<OfflineBanner message="Fără conexiune" />);
    expect(screen.getByText('Fără conexiune')).toBeTruthy();
  });
});

describe('Loading', () => {
  it('is a progress bar named by its label', async () => {
    await themed(<Loading label="Se încarcă" />);
    expect(
      ancestor(screen.getByText('Se încarcă'), (p) => p.accessibilityRole === 'progressbar').props.accessibilityLabel,
    ).toBe('Se încarcă');
  });
});

describe('ToggleRow', () => {
  it('names the switch by the label, shows the hint and reports a change', async () => {
    const onValueChange = jest.fn();
    await themed(
      <ToggleRow label="Partajare" hint="Antrenorul vede jurnalul" value={false} onValueChange={onValueChange} />,
    );
    expect(screen.getByText('Antrenorul vede jurnalul')).toBeTruthy();
    await fireEvent(screen.getByLabelText('Partajare'), 'valueChange', true);
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('toggles from a touch anywhere on the row, and not while disabled', async () => {
    const onValueChange = jest.fn();
    await themed(<ToggleRow label="Partajare" value onValueChange={onValueChange} />);
    await fireEvent.press(screen.getByText('Partajare'));
    expect(onValueChange).toHaveBeenCalledWith(false);
    onValueChange.mockClear();
    await themed(<ToggleRow label="Oprit" value={false} disabled onValueChange={onValueChange} />);
    await fireEvent.press(screen.getByText('Oprit'));
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('StatusBarStrip', () => {
  const strip = () => (screen.toJSON() ? JSON.stringify(screen.toJSON()) : '');
  const at = (top: number) =>
    themed(
      <SafeAreaProvider initialMetrics={inset}>
        <ChromeInsets.Provider value={{ top, bottom: 0 }}>
          <StatusBarStrip />
        </ChromeInsets.Provider>
      </SafeAreaProvider>,
    );

  it('covers the status bar inset on a screen without a top bar', async () => {
    await at(0);
    expect(strip()).toContain('"height":20');
    expect(strip()).toContain('"position":"absolute"');
  });

  it('draws nothing under a top bar', async () => {
    await at(56);
    expect(strip()).not.toContain('"height":20');
  });
});

describe('ConfirmDialog', () => {
  const props = { title: 'Ștergi?', confirmLabel: 'Șterge', cancelLabel: 'Anulează' };
  it('shows nothing while closed', async () => {
    await themed(<ConfirmDialog {...props} open={false} onConfirm={() => {}} onCancel={() => {}} />);
    expect(screen.queryByText('Ștergi?')).toBeNull();
  });
  it('asks, confirms and cancels', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    await themed(
      <ConfirmDialog
        {...props}
        body="Nu se poate anula"
        tone="danger"
        open
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );
    expect(screen.getByText('Nu se poate anula')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Șterge' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Anulează' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});

describe('Screen', () => {
  it('draws its children inside the safe area and the theme page colour', async () => {
    await render(
      <SafeAreaProvider initialMetrics={inset}>
        <ThemeProvider themeId="dark-solid">
          <Screen>
            <Text>Conținut</Text>
          </Screen>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
    expect(screen.getByText('Conținut')).toBeTruthy();
    const container = ancestor(screen.getByText('Conținut'), (p) => 'backgroundColor' in flat(p.style));
    expect(flat(container.props.style)).toMatchObject({
      backgroundColor: '#0f1424',
      paddingTop: 36,
      paddingBottom: 26,
    });
  });
  it('can scroll', async () => {
    await render(
      <SafeAreaProvider initialMetrics={inset}>
        <ThemeProvider>
          <Screen scroll>
            <Text>Lung</Text>
          </Screen>
        </ThemeProvider>
      </SafeAreaProvider>,
    );
    expect(screen.getByText('Lung')).toBeTruthy();
  });
});
