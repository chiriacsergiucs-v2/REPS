// Component tests of the display components (components.md CMP-019..CMP-025, CMP-028, CMP-029).
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { CivilDate, CivilMonth } from '@reps/shared/time';
import {
  ConflictPanel,
  DateStepper,
  DeniedState,
  EmptyState,
  Icon,
  ICON_NAMES,
  ListRow,
  LoadingState,
  SaveStatus,
  StatusTag,
} from '../../../apps/web/src/ui-kit/index.ts';

describe('CMP-019 EmptyState', () => {
  test('a sentence and an optional action', () => {
    render(<EmptyState text="Nicio intrare" action={<button type="button">Adaugă</button>} />);
    expect(screen.getByText('Nicio intrare')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Adaugă' })).toBeTruthy();
  });
});

describe('CMP-020 LoadingState', () => {
  test('static skeleton rows with a visually hidden "Se încarcă…"', () => {
    render(<LoadingState rows={3} />);
    expect(screen.getByRole('status').textContent).toBe(t('state.loading'));
  });
});

describe('CMP-021 ListRow', () => {
  test('the accessible name is title and meta; the trailing menu is a separate hit area', () => {
    render(
      <ListRow
        to="/REPS/antrenamente/sesiune/1"
        title="Spate și biceps"
        meta="7 dec. 2026"
        trailing={<button type="button">Meniu</button>}
      />,
    );
    const link = screen.getByRole('link', { name: 'Spate și biceps 7 dec. 2026' });
    expect(link.getAttribute('href')).toBe('/REPS/antrenamente/sesiune/1');
    expect(link.contains(screen.getByRole('button', { name: 'Meniu' }))).toBe(false);
  });

  test('without `to` the row is a button', async () => {
    const onPress = vi.fn();
    render(<ListRow onPress={onPress} title="Ana" />);
    await userEvent.click(screen.getByRole('button', { name: 'Ana' }));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});

describe('CMP-022 DateStepper', () => {
  test('day mode: named buttons step across month and year ends; the value is announced politely', async () => {
    const onChange = vi.fn();
    render(
      <DateStepper
        mode="day"
        value={'2026-12-31' as CivilDate}
        today={'2026-12-31' as CivilDate}
        onChange={onChange}
      />,
    );
    expect(screen.getByText('31 decembrie 2026').getAttribute('aria-live')).toBe('polite');
    await userEvent.click(screen.getByRole('button', { name: t('date.nextDay') }));
    expect(onChange).toHaveBeenLastCalledWith('2027-01-01');
    await userEvent.click(screen.getByRole('button', { name: t('date.prevDay') }));
    expect(onChange).toHaveBeenLastCalledWith('2026-12-30');
  });

  test('month mode steps across the year end', async () => {
    const onChange = vi.fn();
    render(<DateStepper mode="month" value={'2026-12' as CivilMonth} onChange={onChange} />);
    expect(screen.getByText('decembrie 2026')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: t('date.nextMonth') }));
    expect(onChange).toHaveBeenLastCalledWith('2027-01');
    await userEvent.click(screen.getByRole('button', { name: t('date.prevMonth') }));
    expect(onChange).toHaveBeenLastCalledWith('2026-11');
  });
});

describe('CMP-023 SaveStatus', () => {
  test('the save-status vocabulary; unconfirmed offers "Încearcă din nou" bound to retry', async () => {
    const retry = vi.fn();
    const { rerender } = render(<SaveStatus state={{ kind: 'saving' }} />);
    expect(screen.getByRole('status').textContent).toBe(t('state.saving'));
    rerender(<SaveStatus state={{ kind: 'savedOnDevice' }} />);
    expect(screen.getByRole('status').textContent).toBe(t('state.savedOnDevice'));
    rerender(<SaveStatus state={{ kind: 'unconfirmed', retry }} />);
    expect(screen.getByRole('status').textContent).toContain(t('state.unconfirmed'));
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(retry).toHaveBeenCalledTimes(1);
    rerender(<SaveStatus state={{ kind: 'error', messageKey: 'error.generic' }} />);
    expect(screen.getByRole('status').textContent).toBe(t('error.generic'));
    rerender(<SaveStatus state={{ kind: 'idle' }} />);
    expect(screen.getByRole('status').textContent).toBe('');
  });
});

describe('CMP-023 SaveStatus focus', () => {
  test('the status takes the focus Retry held once the state moves on', async () => {
    const { rerender } = render(<SaveStatus state={{ kind: 'unconfirmed', retry: () => undefined }} />);
    screen.getByRole('button', { name: t('action.retry') }).focus();
    rerender(<SaveStatus state={{ kind: 'saving' }} />);
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('status')));
  });
});

describe('CMP-024 ConflictPanel', () => {
  test('both values are visible with the two choices', async () => {
    const onReapply = vi.fn();
    const onDrop = vi.fn();
    render(
      <ConflictPanel current={<p>8 repetări</p>} mine={<p>10 repetări</p>} onReapply={onReapply} onDrop={onDrop} />,
    );
    expect(screen.getByText(t('conflict.title'))).toBeTruthy();
    expect(screen.getByRole('heading', { name: t('conflict.current') })).toBeTruthy();
    expect(screen.getByText('8 repetări')).toBeTruthy();
    expect(screen.getByText('10 repetări')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: t('conflict.reapply') }));
    await userEvent.click(screen.getByRole('button', { name: t('conflict.drop') }));
    expect(onReapply).toHaveBeenCalledTimes(1);
    expect(onDrop).toHaveBeenCalledTimes(1);
  });
});

describe('CMP-025 DeniedState', () => {
  test('shows k:error.denied and a link back', () => {
    render(<DeniedState backTo="/REPS/conexiuni" />);
    expect(screen.getByRole('alert').textContent).toContain(t('error.denied'));
    expect(screen.getByRole('link', { name: t('action.back') }).getAttribute('href')).toBe('/REPS/conexiuni');
  });
});

describe('CMP-028 Icon', () => {
  test('every IconName has an SVG, always aria-hidden', () => {
    expect(ICON_NAMES).toHaveLength(45);
    for (const name of ICON_NAMES) {
      const { container, unmount } = render(<Icon name={name} />);
      const svg = container.firstElementChild;
      expect(svg?.tagName.toLowerCase()).toBe('svg');
      expect(svg?.getAttribute('aria-hidden')).toBe('true');
      expect(svg?.firstElementChild?.getAttribute('d')).toMatch(/^M/);
      unmount();
    }
  });
});

describe('CMP-029 StatusTag', () => {
  test('a tone with its text: status is never colour alone (A-08)', () => {
    render(<StatusTag tone="warn" text="Neconfirmat încă" icon="alert" />);
    expect(screen.getByText('Neconfirmat încă')).toBeTruthy();
  });
});
