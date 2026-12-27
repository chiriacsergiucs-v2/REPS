// planning/test-gaps.md "Audit batch B039" (P5-90): on Android every kit target is at least 48dp. The size is read from
// the drawn styles; nothing is measured on a device.
import './gaps2-android.ts';
import {
  Button,
  Checkbox,
  Chip,
  ChoiceGroup,
  IconButton,
  ListRow,
  MIN_TARGET,
  TextButton,
  TextField,
  ThemeProvider,
  ToggleRow,
} from '@reps/ui-native';
import { render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import type { TestInstance } from 'test-renderer';

const height = (node: TestInstance) => {
  const style = StyleSheet.flatten(node.props.style as never) as { height?: number; minHeight?: number };
  return style.minHeight ?? style.height ?? 0;
};

const framed = (node: TestInstance): TestInstance => (height(node) > 0 || !node.parent ? node : framed(node.parent));

it('gives every kit target at least 48dp', async () => {
  const press = jest.fn();
  await render(
    <ThemeProvider themeId="dark-solid">
      <Button label="Buton" onPress={press} />
      <Button variant="secondary" label="Secundar" onPress={press} />
      <TextButton label="Text" onPress={press} />
      <IconButton icon="trash" label="Pictogramă" onPress={press} />
      <Checkbox label="Bifă" checked={false} onChange={press} />
      <Chip text="Cip" onPress={press} />
      <ChoiceGroup legend="Alege" value={null} options={[{ value: 'a', label: 'Varianta' }]} onChange={press} />
      <ListRow title="Rând" onPress={press} />
      <ToggleRow label="Comutator" value={false} onValueChange={press} />
      <TextField label="Câmp" value="" onChangeText={press} />
    </ThemeProvider>,
  );
  expect(MIN_TARGET).toBe(48);
  const targets = [
    screen.getByRole('button', { name: 'Buton' }),
    screen.getByRole('button', { name: 'Secundar' }),
    screen.getByRole('button', { name: 'Text' }),
    screen.getByRole('button', { name: 'Pictogramă' }),
    screen.getByRole('checkbox', { name: 'Bifă' }),
    // The chip's size is on the pill inside its pressable.
    screen.getByRole('button', { name: 'Cip' }).children[0] as TestInstance,
    screen.getByRole('radio', { name: 'Varianta' }),
    screen.getByRole('button', { name: /^Rând/ }),
    // The switch keeps its native size; its row is the card around it.
    framed(screen.getByText('Comutator')),
    screen.getByLabelText('Câmp'),
  ];
  for (const target of targets) expect(height(target)).toBeGreaterThanOrEqual(48);
});
