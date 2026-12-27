// The end-of-timer signal (Task 121, audit fc4 B5 UI-10): a vibration and a tone once the app is visible, the end is
// recent and the rest alert setting is on; nothing otherwise, and a refused sound never throws.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { saveRestAlert } from '../../../apps/web/src/platform/device-preferences.ts';

const vibrate = vi.fn();
const started = vi.fn();
let state: AudioContextState = 'running';

class FakeAudio {
  currentTime = 0;
  destination = {};
  get state() {
    return state;
  }
  resume = vi.fn(async () => undefined);
  createGain = () => ({ gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, connect: vi.fn() });
  createOscillator = () => ({ frequency: { value: 0 }, connect: vi.fn(), start: started, stop: vi.fn() });
}

const load = async () => {
  vi.resetModules();
  return import('../../../apps/web/src/platform/end-signal.ts');
};

beforeEach(() => {
  state = 'running';
  vibrate.mockClear();
  started.mockClear();
  localStorage.clear();
  vi.stubGlobal('AudioContext', FakeAudio);
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'vibrate');
});

describe('signalEnd', () => {
  test('a recent end vibrates and plays the tone that the starting press allowed', async () => {
    const { prepareEndSound, signalEnd } = await load();
    prepareEndSound();
    signalEnd(Date.now());
    expect(vibrate).toHaveBeenCalledOnce();
    expect(started).toHaveBeenCalledOnce();
  });

  test('without a press there is no sound, only the vibration', async () => {
    const { signalEnd } = await load();
    signalEnd(Date.now());
    expect(vibrate).toHaveBeenCalledOnce();
    expect(started).not.toHaveBeenCalled();
  });

  test.each([
    ['an end seen late', () => undefined, -5000],
    ['a hidden page', () => vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden'), 0],
    ['the setting off', () => saveRestAlert(false), 0],
  ])('%s stays silent', async (_name, arrange, offset) => {
    const { prepareEndSound, signalEnd } = await load();
    prepareEndSound();
    arrange();
    signalEnd(Date.now() + offset);
    expect(vibrate).not.toHaveBeenCalled();
    expect(started).not.toHaveBeenCalled();
  });

  test('a browser that refuses sound or has no vibration does not throw', async () => {
    vi.stubGlobal(
      'AudioContext',
      vi.fn(function () {
        throw new Error('not allowed');
      }),
    );
    Reflect.deleteProperty(navigator, 'vibrate');
    const { prepareEndSound, signalEnd } = await load();
    expect(() => {
      prepareEndSound();
      signalEnd(Date.now());
    }).not.toThrow();
  });
});
