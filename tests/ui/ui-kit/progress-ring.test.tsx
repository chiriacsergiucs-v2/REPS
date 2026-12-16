// ProgressRing (Task 695, UI-D30): a fraction below 0 or not a number draws an empty ring, above 1 a full one, and the
// ring is hidden from assistive technology (the figures stay as text beside it, WCAG 1.4.1).
import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { ProgressRing } from '../../../apps/web/src/ui-kit/index.ts';

const CIRCUMFERENCE = 2 * Math.PI * 45;

function offsetOf(fraction: number): number {
  const { container, unmount } = render(<ProgressRing fraction={fraction} />);
  const ring = container.querySelector('svg.ring') as SVGElement;
  const offset = Number(ring.style.getPropertyValue('--ring-offset'));
  unmount();
  return offset;
}

describe('ProgressRing', () => {
  test('an empty ring for a fraction of 0, below 0 and not a number; a full ring for 1 and above 1', () => {
    expect(offsetOf(0)).toBeCloseTo(CIRCUMFERENCE, 6);
    expect(offsetOf(-0.5)).toBeCloseTo(CIRCUMFERENCE, 6);
    expect(offsetOf(Number.NaN)).toBeCloseTo(CIRCUMFERENCE, 6);
    expect(offsetOf(Number.POSITIVE_INFINITY)).toBeCloseTo(CIRCUMFERENCE, 6);
    expect(offsetOf(1)).toBeCloseTo(0, 6);
    expect(offsetOf(1.8)).toBeCloseTo(0, 6);
  });

  test('a fraction between 0 and 1 draws that share of the ring', () => {
    expect(offsetOf(0.25)).toBeCloseTo(CIRCUMFERENCE * 0.75, 6);
    expect(offsetOf(0.5)).toBeCloseTo(CIRCUMFERENCE * 0.5, 6);
  });

  test('the ring is hidden from assistive technology, not focusable, and has no role or name', () => {
    const { container } = render(<ProgressRing fraction={0.4} tone="exercise" />);
    const ring = container.querySelector('svg.ring') as SVGElement;
    expect(ring.getAttribute('aria-hidden')).toBe('true');
    expect(ring.getAttribute('focusable')).toBe('false');
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(ring.classList.contains('ring--exercise')).toBe(true);
  });

  test('the default tone is move', () => {
    const { container } = render(<ProgressRing fraction={0.4} />);
    expect(container.querySelector('svg.ring')?.classList.contains('ring--move')).toBe(true);
  });
});
