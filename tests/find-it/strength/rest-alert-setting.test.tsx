// Audit S34: the end-of-rest signal can be switched off on the account screen; it is on until then, and kept on the device.
import { render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { RestAlertSetting } from '../../../apps/web/src/domains/identity/ui/RestAlertSetting.tsx';
import { useRestEndSignal } from '../../../apps/web/src/domains/strength/ui/useRestEndSignal.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/strength.ts';
import '../modules/identity.ts';

const vibrate = vi.fn();
const endRest = () => renderHook(() => useRestEndSignal(1_000, 1_000));

afterEach(() => {
  vibrate.mockReset();
  window.localStorage.clear();
  Reflect.deleteProperty(navigator, 'vibrate');
});

test('an end seen more than three seconds late gives no signal', () => {
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
  renderHook(() => useRestEndSignal(1_000, 4_001));
  expect(vibrate).not.toHaveBeenCalled();
  renderHook(() => useRestEndSignal(1_000, 4_000));
  expect(vibrate).toHaveBeenCalledTimes(1);
});

describe.each(WIDTHS)('audit S34 at %i px', (width) => {
  test('the switch is on by default, silences the signal when off and stays off', async () => {
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
    endRest();
    expect(vibrate).toHaveBeenCalledTimes(1);

    const { user, unmount } = renderApp({ route: '/cont', width, account: CLIENT });
    const setting = await screen.findByRole('checkbox', { name: t('account.restAlert') });
    expect((setting as HTMLInputElement).checked).toBe(true);
    await user.click(setting);
    endRest();
    expect(vibrate).toHaveBeenCalledTimes(1);

    // Stored on the device: a fresh mount reads it back (renderApp would clear the device first).
    unmount();
    expect(window.localStorage.getItem('reps.restAlert')).toBe('off');
    render(<RestAlertSetting />);
    expect((screen.getByRole('checkbox', { name: t('account.restAlert') }) as HTMLInputElement).checked).toBe(false);
  });
});
