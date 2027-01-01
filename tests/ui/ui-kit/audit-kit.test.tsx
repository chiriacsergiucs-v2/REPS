// UI audit 2027-01-01, shared kit: a macro without a target draws no bar (it would read as 0% reached), a chart is drawn
// at the width it is measured at, and a dialog keeps its one history entry when StrictMode runs its effect twice.
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Dialog, LineChart, MacroBar } from '../../../apps/web/src/ui-kit/index.ts';

afterEach(async () => {
  cleanup();
  vi.unstubAllGlobals();
  await new Promise((resolve) => setTimeout(resolve, 30));
});

describe('MacroBar', () => {
  test('draws the bar with a target and none without one, the value staying written', () => {
    const { container, rerender } = render(<MacroBar label="Proteine" valueText="40 / 100 g" fraction={0.4} />);
    expect(container.querySelector('.macro__track')).not.toBeNull();
    rerender(<MacroBar label="Proteine" valueText="40 g" fraction={0} hasTarget={false} />);
    expect(container.querySelector('.macro__track')).toBeNull();
    expect(screen.getByText('40 g')).toBeTruthy();
  });
});

describe('LineChart width', () => {
  test('the drawing takes the measured width of its box', () => {
    let measure: ((entries: unknown[]) => void) | undefined;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: (entries: unknown[]) => void) {
          measure = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    const { container } = render(
      <LineChart title="Energie" xLabel="Ziua" yLabel="kcal" points={[{ label: '1 dec.', value: 100 }]} />,
    );
    const viewBox = () => container.querySelector('svg')?.getAttribute('viewBox');
    expect(viewBox()).toBe('0 0 320 180');
    act(() => measure?.([{ contentRect: { width: 612.4 } }]));
    expect(viewBox()).toBe('0 0 612 180');
  });
});

describe('Dialog under StrictMode', () => {
  function Host() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Deschide
        </button>
        <Dialog title="Nota" open={open} onClose={() => setOpen(false)}>
          <p>text</p>
        </Dialog>
      </>
    );
  }

  test('opening pushes one entry, the dialog stays open, and closing steps back once', async () => {
    render(
      <StrictMode>
        <Host />
      </StrictMode>,
    );
    const back = vi.spyOn(window.history, 'back');
    await userEvent.click(screen.getByRole('button', { name: 'Deschide' }));
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByRole('dialog', { name: 'Nota' })).toBeTruthy();
    expect(window.history.state).toMatchObject({ repsDialog: 1 });
    expect(back).not.toHaveBeenCalled();
    act(() => window.history.back());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    back.mockRestore();
  });
});
