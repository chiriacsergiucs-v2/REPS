// ScanFallbackSheet (Task 334, PF-097, UI-145; F-015): each reason shows its own body text, the label button calls
// `onEnterLabel`, the name-search button shows only when `onSearchName` is given, Cancel and Escape call `onCancel`, and
// the open sheet passes the accessibility scan at phone and desktop width (T-194, T-198). Rendered directly.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  ScanFallbackSheet,
  type ScanFallbackReason,
} from '../../../apps/web/src/domains/food/ui/ScanFallbackSheet.tsx';
import { t, type MessageKey } from '@reps/i18n';

const WIDTHS = [390, 1280] as const;

afterEach(() => {
  vi.unstubAllGlobals();
});

function atWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  window.matchMedia = (query: string) =>
    ({
      matches: [...query.matchAll(/\(min-width:\s*(\d+)px\)/g)].every((m) => width >= Number(m[1])),
      media: query,
      onchange: null,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      addListener: () => undefined,
      removeListener: () => undefined,
      dispatchEvent: () => false,
    }) as MediaQueryList;
}

const BODY: Record<ScanFallbackReason, MessageKey> = {
  not_found: 'food.scan.fallback.notFound',
  wrong_choice: 'food.scan.fallback.wrongChoice',
  unreadable: 'food.scan.fallback.unreadable',
};

function sheet(
  reason: ScanFallbackReason,
  handlers: { onEnterLabel?: () => void; onSearchName?: () => void; onCancel?: () => void } = {},
) {
  return (
    <ScanFallbackSheet
      open
      reason={reason}
      onEnterLabel={handlers.onEnterLabel ?? (() => undefined)}
      {...(handlers.onSearchName ? { onSearchName: handlers.onSearchName } : {})}
      onCancel={handlers.onCancel ?? (() => undefined)}
    />
  );
}

describe('Task 334 ScanFallbackSheet', () => {
  test.each(Object.keys(BODY) as ScanFallbackReason[])(
    'T-194 the reason "%s" shows its own body text and no other',
    (reason) => {
      render(sheet(reason));
      const dialog = screen.getByRole('dialog', { name: t('food.scan.fallback.title') });
      expect(within(dialog).getByText(t(BODY[reason]))).toBeTruthy();
      for (const other of Object.keys(BODY) as ScanFallbackReason[])
        if (other !== reason) expect(within(dialog).queryByText(t(BODY[other]))).toBeNull();
    },
  );

  test('the label button calls onEnterLabel once and nothing else', async () => {
    const onEnterLabel = vi.fn();
    const onCancel = vi.fn();
    render(sheet('not_found', { onEnterLabel, onCancel }));
    await userEvent.click(screen.getByRole('button', { name: t('food.scan.fallback.enterLabel') }));
    expect(onEnterLabel).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  test('the name-search button shows only when onSearchName is given and calls it', async () => {
    const first = render(sheet('unreadable'));
    expect(screen.queryByRole('button', { name: t('food.scan.fallback.searchName') })).toBeNull();
    first.unmount();
    const onSearchName = vi.fn();
    const onEnterLabel = vi.fn();
    render(sheet('unreadable', { onSearchName, onEnterLabel }));
    await userEvent.click(screen.getByRole('button', { name: t('food.scan.fallback.searchName') }));
    expect(onSearchName).toHaveBeenCalledTimes(1);
    expect(onEnterLabel).not.toHaveBeenCalled();
  });

  test('Cancel calls onCancel', async () => {
    const onCancel = vi.fn();
    const onEnterLabel = vi.fn();
    render(sheet('wrong_choice', { onCancel, onEnterLabel }));
    await userEvent.click(screen.getByRole('button', { name: t('food.scan.fallback.cancel') }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onEnterLabel).not.toHaveBeenCalled();
  });

  test('Escape calls onCancel', async () => {
    const onCancel = vi.fn();
    render(sheet('not_found', { onCancel }));
    await userEvent.keyboard('{Escape}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('closed, the sheet renders nothing', () => {
    render(
      <ScanFallbackSheet open={false} reason="not_found" onEnterLabel={() => undefined} onCancel={() => undefined} />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  describe.each(WIDTHS)('at %i px', (width) => {
    test.each(Object.keys(BODY) as ScanFallbackReason[])(
      'T-198 the open sheet for "%s" passes the accessibility scan, with and without the search button',
      (reason) => {
        atWidth(width);
        const plain = render(sheet(reason));
        expect(document.body).toBeAccessible();
        plain.unmount();
        render(sheet(reason, { onSearchName: () => undefined }));
        expect(document.body).toBeAccessible();
      },
    );
  });
});
