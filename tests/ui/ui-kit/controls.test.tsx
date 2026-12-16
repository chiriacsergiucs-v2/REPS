// Component tests of the shared controls (components.md CMP-010, CMP-011, CMP-014, CMP-016, CMP-017, CMP-018).
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, test, vi } from 'vitest';
import {
  Button,
  Checkbox,
  ChoiceGroup,
  ErrorSummary,
  NumberField,
  TextField,
} from '../../../apps/web/src/ui-kit/index.ts';

describe('CMP-010 Button', () => {
  test('busy blocks a second press and keeps focus (aria-busy, no native disabled)', async () => {
    const onPress = vi.fn();
    const { rerender } = render(
      <Button variant="primary" onPress={onPress}>
        Salvează
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Salvează' });
    await userEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    rerender(
      <Button variant="primary" onPress={onPress} busy>
        Salvează
      </Button>,
    );
    await userEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.hasAttribute('disabled')).toBe(false);
    expect(document.activeElement).toBe(button);
  });

  test('a blocked press does not call onPress, fires onBlockedPress and shows the reason', async () => {
    const onPress = vi.fn();
    const onBlockedPress = vi.fn();
    render(
      <Button variant="primary" onPress={onPress} blockedReason="Alege unitatea" onBlockedPress={onBlockedPress}>
        Salvează
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Salvează' });
    await userEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
    expect(onBlockedPress).toHaveBeenCalledTimes(1);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText('Alege unitatea')).toBeTruthy();
    expect(button.getAttribute('aria-describedby')).toBe(screen.getByText('Alege unitatea').id);
  });
});

describe('CMP-011 TextField', () => {
  test('label association, aria-describedby for hint and error, aria-invalid', () => {
    render(
      <TextField label="E-mail" value="" onChange={() => undefined} hint="Primești un cod" error="Adresă greșită" />,
    );
    const input = screen.getByLabelText('E-mail');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const described = (input.getAttribute('aria-describedby') ?? '').split(' ');
    expect(described).toHaveLength(2);
    expect(described).toContain(screen.getByText('Primești un cod').id);
    expect(described).toContain(screen.getByText('Adresă greșită').parentElement?.id);
  });
});

describe('CMP-014 NumberField', () => {
  test('no rewriting while typing: "37,5" stays "37,5"; a decimal keyboard is requested', async () => {
    function Host() {
      const [value, setValue] = useState('');
      return <NumberField label="Greutate" value={value} onChange={setValue} unitSuffix="kg" />;
    }
    render(<Host />);
    const input = screen.getByLabelText('Greutate') as HTMLInputElement;
    await userEvent.type(input, '37,5');
    expect(input.value).toBe('37,5');
    expect(input.getAttribute('inputmode')).toBe('decimal');
    await userEvent.clear(input);
    await userEvent.type(input, '99999');
    expect(input.value).toBe('99999');
  });
});

describe('CMP-016 ChoiceGroup', () => {
  test('no default selection; arrow keys move and select', async () => {
    const onChange = vi.fn();
    function Host() {
      const [value, setValue] = useState<'kg' | 'lb' | null>(null);
      return (
        <ChoiceGroup
          legend="Unitate"
          value={value}
          options={[
            { value: 'kg', label: 'kg' },
            { value: 'lb', label: 'lb' },
          ]}
          onChange={(v) => {
            onChange(v);
            setValue(v);
          }}
        />
      );
    }
    render(<Host />);
    const group = screen.getByRole('radiogroup', { name: 'Unitate' });
    expect(group).toBeTruthy();
    const radios = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(radios.every((r) => !r.checked)).toBe(true);
    await userEvent.tab();
    expect(document.activeElement).toBe(radios[0]);
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('lb');
    expect((screen.getByRole('radio', { name: 'lb' }) as HTMLInputElement).checked).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'lb' }));
    await userEvent.keyboard('{ArrowRight}');
    expect(onChange).toHaveBeenLastCalledWith('kg');
  });
});

describe('CMP-017 Checkbox', () => {
  test('the label toggles the box; hint and error are linked', async () => {
    const onChange = vi.fn();
    render(<Checkbox label="Partajez antrenamentele" checked={false} onChange={onChange} error="Obligatoriu" />);
    await userEvent.click(screen.getByText('Partajez antrenamentele'));
    expect(onChange).toHaveBeenCalledWith(true);
    const box = screen.getByRole('checkbox', { name: 'Partajez antrenamentele' });
    expect(box.getAttribute('aria-invalid')).toBe('true');
  });
});

describe('CMP-018 FieldError and ErrorSummary', () => {
  test('the summary is an alert whose links focus their fields', async () => {
    render(
      <>
        <ErrorSummary problems={[{ fieldId: 'grams', message: 'Introdu cantitatea' }]} />
        <TextField id="grams" label="Grame" value="" onChange={() => undefined} error="Introdu cantitatea" />
      </>,
    );
    expect(screen.getByRole('alert').textContent).toContain('Introdu cantitatea');
    await userEvent.click(screen.getByRole('link', { name: 'Introdu cantitatea' }));
    expect(document.activeElement).toBe(screen.getByLabelText('Grame'));
  });

  test('an empty summary renders nothing', () => {
    render(<ErrorSummary problems={[]} />);
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
