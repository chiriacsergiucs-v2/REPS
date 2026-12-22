// Row 45 (Task 893), jsdom part: each Banner tone draws its own icon shape, and the week marks "logged" and "goal"
// differ by shape (a hollow ring and a filled dot), not only by colour (WCAG 1.4.1). The token contrast half is
// tests/platform/tokens-contrast.test.ts.
import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { Banner, type BannerProps } from '../../../apps/web/src/ui-kit/Banner.tsx';
import { WeekStrip } from '../../../apps/web/src/ui-kit/WeekStrip.tsx';

/** The declarations of one rule of kit.css (jsdom does not expand shorthands that use var()). */
const css = readFileSync('apps/web/src/ui-kit/kit.css', 'utf8');
const rule = (selector: string): string => {
  const found = new RegExp(`\\n\\${selector} \\{([^}]*)\\}`).exec(css);
  if (!found?.[1]) throw new Error(`no rule ${selector}`);
  return found[1];
};

const TONES: BannerProps['tone'][] = ['info', 'warn', 'ok', 'error'];

describe('Banner tone icons', () => {
  test('the four tones draw four different icon shapes, each beside its text', () => {
    const shapes = TONES.map((tone) => {
      const { unmount } = render(<Banner tone={tone} text="Mesaj" />);
      const banner = screen.getByRole('status');
      expect(banner.textContent).toBe('Mesaj');
      const icon = banner.querySelector('.banner__icon svg');
      expect(icon).not.toBeNull();
      const shape = icon?.innerHTML ?? '';
      unmount();
      return shape;
    });
    expect(new Set(shapes).size).toBe(TONES.length);
  });
});

describe('WeekStrip marks', () => {
  test('logged is a hollow ring and goal is a filled dot; a day with no entry has neither', () => {
    const days = (['none', 'logged', 'goal'] as const).map((status, i) => ({
      date: `2026-12-0${i + 1}`,
      weekday: 'L',
      dayNumber: String(i + 1),
      status,
      statusText: status,
    }));
    render(<WeekStrip label="Săptămâna" days={days} selected="2026-12-01" onSelect={() => undefined} />);
    for (const status of ['none', 'logged', 'goal']) {
      const day = screen.getByRole('button', { name: status });
      expect(day.classList.contains(`week__day--${status}`)).toBe(true);
      expect(day.querySelector('.week__mark')).not.toBeNull();
    }
    const logged = rule('.week__day--logged .week__mark');
    const goal = rule('.week__day--goal .week__mark');
    expect(logged).toContain('border: 2px solid var(--ink);');
    expect(logged).toContain('background: transparent;');
    expect(goal).toContain('background: var(--ink);');
    expect(rule('.week__mark')).not.toContain('border:');
    expect(css).not.toContain('.week__day--none');
  });
});
