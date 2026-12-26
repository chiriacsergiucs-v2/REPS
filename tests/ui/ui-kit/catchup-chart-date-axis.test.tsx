// UI audit B3: the chart writes the ends of its date axis, the chosen period's when there is one.
import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { LineChart } from '../../../apps/web/src/ui-kit/index.ts';

const points = [
  { label: '3 dec.', date: '2026-12-03', value: 1 },
  { label: '6 dec.', date: '2026-12-06', value: 2 },
];
const chart = { title: 'Serii', xLabel: 'Zi', yLabel: 'Număr', points };
/** The axis text is in the drawing, not in the table (the table holds the points only). */
const drawn = (text: string) => screen.queryAllByText(text, { selector: 'text' });

test('with a period the axis ends are the period, not the first and last point', () => {
  const range = { from: '2026-12-02', to: '2026-12-08', fromLabel: '2 dec.', toLabel: '8 dec.' };
  render(<LineChart {...chart} range={range} />);
  expect(drawn('2 dec.')).toHaveLength(1);
  expect(drawn('8 dec.')).toHaveLength(1);
  expect(drawn('3 dec.')).toHaveLength(0);
});

test('without a period the axis ends are the first and last point', () => {
  render(<LineChart {...chart} />);
  expect(drawn('3 dec.')).toHaveLength(1);
  expect(drawn('6 dec.')).toHaveLength(1);
});
