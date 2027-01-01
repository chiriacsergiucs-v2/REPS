// Audit P5-23: the scan fallback sheet (UI-145) asks before closing over a typed problem report, and closes at once
// with nothing typed.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tReport } from '@reps/i18n/catalog-report';
import { ScanFallbackSheet } from '../../../apps/web/src/domains/food/ui/ScanFallbackSheet.tsx';
import { CLIENT } from '../setup.tsx';
import '../modules/food.ts';

beforeEach(() => vi.stubGlobal('__FEATURE_F_135__', true));
afterEach(() => vi.unstubAllGlobals());

const open = () => {
  const onCancel = vi.fn();
  render(
    <ScanFallbackSheet open reason="not_found" onEnterLabel={vi.fn()} onCancel={onCancel} accountId={CLIENT.id} />,
  );
  return { onCancel, user: userEvent.setup() };
};
const cancel = () => screen.getByRole('button', { name: t('food.scan.fallback.cancel') });

describe('the scan fallback sheet', () => {
  test('with nothing typed, cancel closes without a question', async () => {
    const { onCancel, user } = open();
    await user.click(cancel());
    expect(onCancel).toHaveBeenCalledOnce();
    expect(screen.queryByRole('alertdialog')).toBeNull();
  });

  test('a typed report is asked about: keep stays with the text, discard closes', async () => {
    const { onCancel, user } = open();
    await user.click(screen.getByRole('button', { name: tReport('food.scan.report.action') }));
    const box = screen.getByRole<HTMLTextAreaElement>('textbox', { name: tReport('food.scan.report.description') });
    await user.type(box, 'lipsă');
    await user.click(cancel());
    const first = await screen.findByRole('alertdialog');
    await user.click(within(first).getByRole('button', { name: t('dialog.discard.keep') }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(box.value).toBe('lipsă');
    expect(onCancel).not.toHaveBeenCalled();
    await user.click(cancel());
    const second = await screen.findByRole('alertdialog');
    await user.click(within(second).getByRole('button', { name: t('dialog.discard.confirm') }));
    await waitFor(() => expect(onCancel).toHaveBeenCalledOnce());
  });
});
