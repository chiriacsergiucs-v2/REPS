// Task 715 part C (D-729 catch-up for Tasks 708 and 713): Checkbox, ChoiceGroup and the glass Surface of @reps/ui-native.
import { Checkbox, ChoiceGroup, Surface, ThemeProvider, type BlurComponent } from '@reps/ui-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { Text } from 'react-native';

type ThemeId = 'dark-glass' | 'dark-solid' | 'light-glass' | 'light-solid';
const themed = (ui: ReactElement, themeId?: ThemeId, blur?: BlurComponent) =>
  render(
    <ThemeProvider {...(themeId ? { themeId } : {})} {...(blur ? { blur } : {})}>
      {ui}
    </ThemeProvider>,
  );

describe('Checkbox', () => {
  it('reports the toggled value and names itself with its label and state', async () => {
    const onChange = jest.fn();
    await themed(<Checkbox label="Accept" checked={false} onChange={onChange} />);
    const box = screen.getByRole('checkbox', { name: 'Accept' });
    expect(box.props.accessibilityState).toMatchObject({ checked: false });
    await fireEvent.press(box);
    expect(onChange).toHaveBeenCalledWith(true);
  });
  it('reports false when it is ticked', async () => {
    const onChange = jest.fn();
    await themed(<Checkbox label="Accept" checked onChange={onChange} />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Accept' }));
    expect(onChange).toHaveBeenCalledWith(false);
  });
  it('does not change while disabled and shows its error text', async () => {
    const onChange = jest.fn();
    await themed(<Checkbox label="Accept" checked={false} onChange={onChange} disabled errorText="Required" />);
    await fireEvent.press(screen.getByRole('checkbox', { name: 'Accept' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText('Required')).toBeTruthy();
  });
});

describe('ChoiceGroup', () => {
  const options = [
    { value: 'kg', label: 'kg' },
    { value: 'lb', label: 'lb' },
  ] as const;
  it('is a radio group named by its legend, with the chosen option selected', async () => {
    await themed(<ChoiceGroup legend="Unit" value="lb" options={options} onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'lb' }).props.accessibilityState).toMatchObject({ selected: true });
    expect(screen.getByRole('radio', { name: 'kg' }).props.accessibilityState).toMatchObject({ selected: false });
    expect(screen.getByText('Unit')).toBeTruthy();
  });
  it('has nothing selected while nothing is chosen, and reports the pressed option', async () => {
    const onChange = jest.fn();
    await themed(<ChoiceGroup legend="Unit" value={null} options={options} onChange={onChange} />);
    expect(screen.getByRole('radio', { name: 'kg' }).props.accessibilityState).toMatchObject({ selected: false });
    await fireEvent.press(screen.getByRole('radio', { name: 'kg' }));
    expect(onChange).toHaveBeenCalledWith('kg');
  });
  it('does not report while disabled and shows its error text', async () => {
    const onChange = jest.fn();
    await themed(
      <ChoiceGroup legend="Unit" value={null} options={options} onChange={onChange} disabled errorText="Choose" />,
    );
    await fireEvent.press(screen.getByRole('radio', { name: 'kg' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByText('Choose')).toBeTruthy();
  });
});

describe('Surface', () => {
  const Blur: BlurComponent = ({ intensity, tint }) => <Text>{`blur:${intensity}:${tint}`}</Text>;
  it('draws the blur, the top highlight and the shadow in a glass theme', async () => {
    await themed(
      <Surface>
        <Text>inside</Text>
      </Surface>,
      'dark-glass',
      Blur,
    );
    expect(screen.getByText('blur:66:dark')).toBeTruthy();
    const root = screen.getByText('inside').parent;
    const style = Object.assign({}, ...[root?.props.style].flat(Infinity).filter(Boolean));
    expect(style).toMatchObject({ shadowColor: '#000000', shadowOpacity: 0.35, shadowRadius: 15 });
    // The card does not clip (iOS would cut the shadow off); the view around the glass layers does.
    expect(style.overflow).toBeUndefined();
    const clip = screen.getByText('blur:66:dark').parent;
    expect(Object.assign({}, ...[clip?.props.style].flat(Infinity).filter(Boolean))).toMatchObject({
      overflow: 'hidden',
    });
  });
  it('uses the light tint in a light glass theme', async () => {
    await themed(
      <Surface>
        <Text>inside</Text>
      </Surface>,
      'light-glass',
      Blur,
    );
    expect(screen.getByText('blur:66:light')).toBeTruthy();
  });
  it('draws no blur and no shadow in a solid theme', async () => {
    await themed(
      <Surface>
        <Text>inside</Text>
      </Surface>,
      'dark-solid',
      Blur,
    );
    expect(screen.queryByText(/^blur:/)).toBeNull();
    const style = Object.assign({}, ...[screen.getByText('inside').parent?.props.style].flat(Infinity).filter(Boolean));
    expect(style.shadowColor).toBeUndefined();
    expect(style.backgroundColor).toBe('#1c1c1e');
  });
  it('keeps the translucent fill and the edge when the app gave no blur component', async () => {
    await themed(
      <Surface>
        <Text>inside</Text>
      </Surface>,
      'dark-glass',
    );
    expect(screen.queryByText(/^blur:/)).toBeNull();
    const style = Object.assign({}, ...[screen.getByText('inside').parent?.props.style].flat(Infinity).filter(Boolean));
    expect(style.shadowOpacity).toBe(0.35);
  });
  it('takes the border colour it is given, for an error card', async () => {
    await themed(
      <Surface borderColor="#fa114f">
        <Text>inside</Text>
      </Surface>,
      'dark-solid',
    );
    const style = Object.assign({}, ...[screen.getByText('inside').parent?.props.style].flat(Infinity).filter(Boolean));
    expect(style.borderColor).toBe('#fa114f');
  });
});
