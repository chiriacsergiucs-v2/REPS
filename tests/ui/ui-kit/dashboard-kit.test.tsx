// Component tests of the dashboard kit CMP-216..CMP-222 on the web (Task 754, ADR-033): KitState, Card, StatTile,
// Chip, WeekStrip, BottomSheet and Banner. Every component renders its default, loading (the label), empty (the text),
// error (the text and a retry that calls `onRetry`) and disabled (`aria-disabled`, presses ignored) states, and keeps
// its role and name: a Card is a region named by its title, a pressable StatTile is one button, a Chip sets
// `aria-pressed`, WeekStrip marks the chosen day `aria-current="date"` and names each day by `statusText`, a
// BottomSheet is a dialog named by its title and a Banner is `role=status`. The text arrives translated; the tests use
// plain Romanian strings and the real `t()` keys the kit does not own.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import {
  Banner,
  BottomSheet,
  Card,
  Chip,
  KitStateView,
  READY,
  StatTile,
  WeekStrip,
  type KitState,
  type WeekDay,
} from '../../../apps/web/src/ui-kit/index.ts';

const LOADING: KitState = { kind: 'loading', label: 'Se încarcă energia' };
const EMPTY: KitState = { kind: 'empty', text: 'Nu ai nimic de arătat' };
const error = (onRetry: () => void): KitState => ({
  kind: 'error',
  text: 'Nu am putut citi datele',
  retryLabel: 'Încearcă din nou',
  onRetry,
});

const DAYS: WeekDay[] = [
  {
    date: '2026-12-07',
    weekday: 'L',
    dayNumber: '7',
    status: 'logged',
    statusText: 'luni 7 decembrie, ai notat mâncare',
  },
  { date: '2026-12-08', weekday: 'M', dayNumber: '8', status: 'none', statusText: 'marți 8 decembrie, nimic notat' },
  {
    date: '2026-12-09',
    weekday: 'M',
    dayNumber: '9',
    status: 'goal',
    statusText: 'miercuri 9 decembrie, ai atins ținta',
  },
];

const dayName = (index: number): string => DAYS[index]?.statusText ?? '';

/** The five states every component of the kit answers to, through one render function. */
type Render = (state: KitState, extra?: { disabled?: boolean }) => ReturnType<typeof render>;

function expectStates(draw: Render, name: string) {
  test(`${name} loading shows its label and no content`, () => {
    draw(LOADING);
    expect(screen.getByText(LOADING.kind === 'loading' ? LOADING.label : '')).toBeTruthy();
    expect(screen.queryByText('CONTENT')).toBeNull();
  });
  test(`${name} empty shows its text`, () => {
    draw(EMPTY);
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
    expect(screen.queryByText('CONTENT')).toBeNull();
  });
  test(`${name} error shows its text and the retry calls onRetry once`, async () => {
    const onRetry = vi.fn();
    draw(error(onRetry));
    expect(screen.getByText('Nu am putut citi datele')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
}

describe('CMP-216..222 KitState', () => {
  test('ready draws nothing', () => {
    const { container } = render(<KitStateView state={READY} />);
    expect(container.firstChild).toBeNull();
  });
  test('loading is a status named by its label; empty is its text', () => {
    const { unmount } = render(<KitStateView state={LOADING} />);
    expect(within(screen.getByRole('status')).getByText('Se încarcă energia')).toBeTruthy();
    unmount();
    render(<KitStateView state={EMPTY} />);
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
  });
  test('error is a status with the text and a retry button that calls onRetry', async () => {
    const onRetry = vi.fn();
    render(<KitStateView state={error(onRetry)} />);
    const status = screen.getByRole('status');
    expect(within(status).getByText('Nu am putut citi datele')).toBeTruthy();
    await userEvent.click(within(status).getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});

describe('CMP-216 Card', () => {
  const draw: Render = (state, extra) =>
    render(
      <Card
        title="Energia de azi"
        state={state}
        {...(extra?.disabled ? { disabled: true, disabledReason: 'Indisponibil acum' } : {})}
      >
        <p>CONTENT</p>
      </Card>,
    );
  expectStates(draw, 'Card');
  test('default is a region named by its title with its content', () => {
    draw(READY);
    const region = screen.getByRole('region', { name: 'Energia de azi' });
    expect(within(region).getByRole('heading', { level: 2, name: 'Energia de azi' })).toBeTruthy();
    expect(within(region).getByText('CONTENT')).toBeTruthy();
    expect(region.getAttribute('aria-disabled')).toBeNull();
  });
  test('the heading level can be 3', () => {
    render(
      <Card title="Mic" headingLevel={3}>
        <p>CONTENT</p>
      </Card>,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Mic' })).toBeTruthy();
  });
  test('loading marks the region busy', () => {
    draw(LOADING);
    expect(screen.getByRole('region', { name: 'Energia de azi' }).getAttribute('aria-busy')).toBe('true');
  });
  test('disabled is aria-disabled, says why and keeps its body inert', () => {
    render(
      <Card title="Energia de azi" disabled disabledReason="Indisponibil acum">
        <button type="button">Apasă</button>
      </Card>,
    );
    const region = screen.getByRole('region', { name: 'Energia de azi' });
    expect(region.getAttribute('aria-disabled')).toBe('true');
    expect(within(region).getByText('Indisponibil acum')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Apasă', hidden: true }).closest('[inert]')).not.toBeNull();
  });
  test('the action sits in the header beside the title', () => {
    render(
      <Card title="Energia de azi" action={<a href="/x">Vezi tot</a>}>
        <p>CONTENT</p>
      </Card>,
    );
    expect(
      within(screen.getByRole('region', { name: 'Energia de azi' })).getByRole('link', { name: 'Vezi tot' }),
    ).toBeTruthy();
  });
});

describe('CMP-217 StatTile', () => {
  const draw: Render = (state, extra) =>
    render(
      <StatTile
        label="Energie"
        value="1.850"
        unit="kcal"
        state={state}
        {...(extra?.disabled ? { disabled: true } : {})}
      />,
    );
  test('default shows the label, the formatted value, the unit and a trend with its text', () => {
    render(
      <StatTile label="Energie" value="1.850" unit="kcal" trend={{ direction: 'up', text: '+120 față de ieri' }} />,
    );
    expect(screen.getByText('Energie')).toBeTruthy();
    expect(screen.getByText('1.850')).toBeTruthy();
    expect(screen.getByText('kcal')).toBeTruthy();
    expect(screen.getByText('+120 față de ieri')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
  test('loading shows the label and the loading label', () => {
    draw(LOADING);
    expect(screen.getByText('Energie')).toBeTruthy();
    expect(screen.getByText('Se încarcă energia')).toBeTruthy();
    expect(screen.queryByText('1.850')).toBeNull();
  });
  test('empty shows its text instead of the value', () => {
    draw(EMPTY);
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
    expect(screen.queryByText('1.850')).toBeNull();
  });
  test('error shows its text and the retry calls onRetry; a tile in error is not a button of its own', async () => {
    const onRetry = vi.fn();
    render(<StatTile label="Energie" value="1.850" onPress={vi.fn()} state={error(onRetry)} />);
    expect(screen.getByText('Nu am putut citi datele')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  test('a pressable tile is one button named by its label, value and unit, and calls onPress', async () => {
    const onPress = vi.fn();
    render(<StatTile label="Energie" value="1.850" unit="kcal" onPress={onPress} />);
    const button = screen.getByRole('button', { name: /Energie.*1\.850.*kcal/ });
    await userEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  test('disabled is aria-disabled and a press is ignored', async () => {
    const onPress = vi.fn();
    render(<StatTile label="Energie" value="1.850" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: /Energie/ });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('CMP-219 Chip', () => {
  test('default without onPress is static text, not a button', () => {
    render(<Chip text="Serie de 3 zile" />);
    expect(screen.getByText('Serie de 3 zile')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
  test('with onPress it is a button; selected sets aria-pressed true, not selected false', async () => {
    const onPress = vi.fn();
    const { rerender } = render(<Chip text="Proteine" selected onPress={onPress} />);
    expect(screen.getByRole('button', { name: 'Proteine' }).getAttribute('aria-pressed')).toBe('true');
    rerender(<Chip text="Proteine" selected={false} onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Proteine' });
    expect(button.getAttribute('aria-pressed')).toBe('false');
    await userEvent.click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });
  test('loading, empty and error show their text; error retries', async () => {
    const onRetry = vi.fn();
    const { rerender } = render(<Chip text="Proteine" state={LOADING} />);
    expect(screen.getByText('Se încarcă energia')).toBeTruthy();
    rerender(<Chip text="Proteine" state={EMPTY} />);
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
    rerender(<Chip text="Proteine" state={error(onRetry)} />);
    expect(screen.getByText('Nu am putut citi datele')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  test('disabled is aria-disabled and a press is ignored', async () => {
    const onPress = vi.fn();
    render(<Chip text="Proteine" onPress={onPress} disabled />);
    const button = screen.getByRole('button', { name: 'Proteine' });
    expect(button.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(button);
    expect(onPress).not.toHaveBeenCalled();
  });
});

describe('CMP-220 WeekStrip', () => {
  const draw = (state: KitState = READY, extra: { disabled?: boolean; onSelect?: (date: string) => void } = {}) =>
    render(
      <WeekStrip
        label="Săptămâna"
        days={DAYS}
        selected="2026-12-08"
        onSelect={extra.onSelect ?? vi.fn()}
        state={state}
        {...(extra.disabled ? { disabled: true } : {})}
      />,
    );
  test('default is a named group; each day is a button named by its statusText and the chosen one is current', () => {
    draw();
    const group = screen.getByRole('group', { name: 'Săptămâna' });
    for (const day of DAYS) expect(within(group).getByRole('button', { name: day.statusText })).toBeTruthy();
    expect(screen.getByRole('button', { name: dayName(1) }).getAttribute('aria-current')).toBe('date');
    expect(screen.getByRole('button', { name: dayName(0) }).getAttribute('aria-current')).toBeNull();
  });
  test('a press on a day gives its date', async () => {
    const onSelect = vi.fn();
    draw(READY, { onSelect });
    await userEvent.click(screen.getByRole('button', { name: dayName(2) }));
    expect(onSelect).toHaveBeenCalledWith('2026-12-09');
  });
  test('loading is busy with its label; empty shows its text; the days are not drawn', () => {
    const { unmount } = draw(LOADING);
    expect(screen.getByRole('group', { name: 'Săptămâna' }).getAttribute('aria-busy')).toBe('true');
    expect(screen.getByText('Se încarcă energia')).toBeTruthy();
    expect(screen.queryByRole('button', { name: dayName(0) })).toBeNull();
    unmount();
    draw(EMPTY);
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
  });
  test('error shows its text and the retry calls onRetry', async () => {
    const onRetry = vi.fn();
    draw(error(onRetry));
    expect(screen.getByText('Nu am putut citi datele')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  test('disabled is aria-disabled on the group and its days, and a press is ignored', async () => {
    const onSelect = vi.fn();
    draw(READY, { disabled: true, onSelect });
    expect(screen.getByRole('group', { name: 'Săptămâna' }).getAttribute('aria-disabled')).toBe('true');
    const day = screen.getByRole('button', { name: dayName(2) });
    expect(day.getAttribute('aria-disabled')).toBe('true');
    await userEvent.click(day);
    expect(onSelect).not.toHaveBeenCalled();
  });
});

describe('CMP-221 BottomSheet', () => {
  const draw = (state: KitState = READY, disabled = false, onClose = vi.fn()) =>
    render(
      <BottomSheet open title="Adaugă un widget" onClose={onClose} state={state} {...(disabled ? { disabled } : {})}>
        <button type="button">CONTENT</button>
      </BottomSheet>,
    );
  test('default is a dialog named by its title with its content', () => {
    draw();
    const dialog = screen.getByRole('dialog', { name: 'Adaugă un widget' });
    expect(within(dialog).getByRole('button', { name: 'CONTENT' })).toBeTruthy();
  });
  test('closed it draws no dialog', () => {
    render(
      <BottomSheet open={false} title="Adaugă un widget" onClose={vi.fn()}>
        <p>CONTENT</p>
      </BottomSheet>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  test('loading, empty and error replace the content; the retry calls onRetry', async () => {
    const onRetry = vi.fn();
    const { unmount: a } = draw(LOADING);
    const dialog = screen.getByRole('dialog', { name: 'Adaugă un widget' });
    expect(within(dialog).getByText('Se încarcă energia')).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: 'CONTENT' })).toBeNull();
    a();
    const { unmount: b } = draw(EMPTY);
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
    b();
    draw(error(onRetry));
    expect(screen.getByText('Nu am putut citi datele')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  test('disabled keeps the content visible but inert', () => {
    draw(READY, true);
    const content = screen.getByRole('button', { name: 'CONTENT', hidden: true });
    expect(content).toBeTruthy();
    expect(content.closest('[inert]')).not.toBeNull();
  });
});

describe('CMP-222 Banner', () => {
  test('default is a status with its text, one action and a dismiss that call their handlers', async () => {
    const act = vi.fn();
    const dismiss = vi.fn();
    render(
      <Banner
        tone="ok"
        text="Ai atins ținta de proteine"
        action={{ label: 'Vezi', onPress: act }}
        dismiss={{ label: 'Închide', onPress: dismiss }}
      />,
    );
    const status = screen.getByRole('status');
    expect(within(status).getByText('Ai atins ținta de proteine')).toBeTruthy();
    await userEvent.click(within(status).getByRole('button', { name: 'Vezi' }));
    await userEvent.click(within(status).getByRole('button', { name: 'Închide' }));
    expect(act).toHaveBeenCalledTimes(1);
    expect(dismiss).toHaveBeenCalledTimes(1);
  });
  test('loading is a busy status with its label; empty shows its text', () => {
    const { unmount } = render(<Banner tone="info" text="Notă" state={LOADING} />);
    expect(screen.getByRole('status', { busy: true })).toBeTruthy();
    expect(screen.getByText('Se încarcă energia')).toBeTruthy();
    expect(screen.queryByText('Notă')).toBeNull();
    unmount();
    render(<Banner tone="info" text="Notă" state={EMPTY} />);
    expect(screen.getByText('Nu ai nimic de arătat')).toBeTruthy();
  });
  test('error shows its text and the retry calls onRetry', async () => {
    const onRetry = vi.fn();
    render(<Banner tone="error" text="Notă" state={error(onRetry)} />);
    expect(screen.getByText('Nu am putut citi datele')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Încearcă din nou' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
  test('disabled is aria-disabled and its actions are inert', () => {
    render(<Banner tone="warn" text="Notă" disabled action={{ label: 'Vezi', onPress: vi.fn() }} />);
    const status = screen.getByRole('status');
    expect(status.getAttribute('aria-disabled')).toBe('true');
    expect(within(status).getByRole('button', { name: 'Vezi', hidden: true }).closest('[inert]')).not.toBeNull();
  });
});
