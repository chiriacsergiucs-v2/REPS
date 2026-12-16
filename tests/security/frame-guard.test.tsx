// T-188 (TH-026, RISK-007; WP-071) jsdom half: the in-app frame check that is the default while OD-3 has not picked a
// header-capable host (ADR-018: a meta-tag CSP cannot set `frame-ancestors`). Inside a frame the entry renders only the
// refusal: no navigation, link, button or form control, and no service worker. The browser half (a foreign page frames
// the production build) is `e2e/security.spec.ts`.
import { render, screen } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { FrameRefusal, isFramed } from '../../apps/web/src/app/FrameGuard.tsx';
import { t } from '../../apps/web/src/platform/i18n/index.ts';

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('T-188 in-app frame check', () => {
  test('T-188 a top-level window is not framed; a window whose top is another window is', () => {
    const self = {};
    expect(isFramed({ self, top: self })).toBe(false);
    expect(isFramed({ self, top: {} })).toBe(true);
    expect(isFramed({ self, top: null })).toBe(true);
    expect(isFramed(window)).toBe(false);
  });

  test('T-188 a window whose top cannot be read is treated as framed', () => {
    const win = {
      self: {},
      get top(): unknown {
        throw new Error('blocked');
      },
    };
    expect(isFramed(win)).toBe(true);
  });

  test('T-188 the refusal is one heading and one paragraph: nothing to click, type or navigate', () => {
    render(<FrameRefusal />);
    expect(screen.getByRole('heading', { level: 1, name: t('security.framed.title') })).toBeTruthy();
    expect(screen.getByText(t('security.framed.body'))).toBeTruthy();
    for (const role of ['link', 'button', 'textbox', 'checkbox', 'navigation'] as const)
      expect(screen.queryAllByRole(role)).toHaveLength(0);
  });

  test('T-188 framed, the entry mounts the refusal instead of the app and registers no service worker', async () => {
    vi.spyOn(window, 'top', 'get').mockReturnValue({} as Window);
    const register = vi.fn();
    vi.resetModules();
    vi.doMock('../../apps/web/src/app/pwa/update.ts', async (original) => ({
      ...(await original<object>()),
      registerServiceWorker: register,
    }));
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);
    await act(async () => {
      await import('../../apps/web/src/main.tsx');
    });
    expect(screen.getByRole('heading', { level: 1, name: t('security.framed.title') })).toBeTruthy();
    expect(screen.queryByRole('navigation')).toBeNull();
    expect(screen.queryByRole('banner')).toBeNull();
    expect(register).not.toHaveBeenCalled();
    vi.doUnmock('../../apps/web/src/app/pwa/update.ts');
  });

  test('T-188 control: at the top level the same entry mounts the app and registers the service worker', async () => {
    const register = vi.fn();
    vi.resetModules();
    vi.doMock('../../apps/web/src/app/pwa/update.ts', async (original) => ({
      ...(await original<object>()),
      registerServiceWorker: register,
    }));
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);
    await act(async () => {
      await import('../../apps/web/src/main.tsx');
    });
    expect(screen.queryByRole('heading', { name: t('security.framed.title') })).toBeNull();
    expect(screen.getByRole('banner')).toBeTruthy();
    expect(register).toHaveBeenCalledTimes(1);
    vi.doUnmock('../../apps/web/src/app/pwa/update.ts');
  });
});
