// The in-app signal when a timer ends while the app is open: the phone vibrates where the browser can and a short tone,
// made on the device, plays; there is no file and no request. It follows the rest alert setting. Both are extras to
// what the screen shows: a browser that lacks or refuses them changes nothing else. Used by the kitchen timers and the
// strength rest timer (domains/strength/ui/useRestEndSignal.ts). The phone app has the same rule in
// apps/mobile/src/platform/rest-alerts.ts.
import { readRestAlert } from './device-preferences.ts';

/** Only when the end is seen this soon after it happened: a late return to the app stays silent. */
const END_WINDOW_MS = 3000;
const VIBRATION_MS = [200, 100, 200];
const TONE_HZ = 880;
const TONE_SECONDS = 0.4;

let audio: AudioContext | null = null;

/** Called from the press that starts a timer: browsers let a page play sound only once a press has allowed it. */
export function prepareEndSound(): void {
  if (typeof AudioContext === 'undefined') return;
  try {
    audio ??= new AudioContext();
    if (audio.state !== 'running') void audio.resume().catch(() => undefined);
  } catch {
    audio = null;
  }
}

function playTone(): void {
  if (!audio || audio.state !== 'running') return;
  try {
    const at = audio.currentTime;
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.2, at);
    gain.gain.linearRampToValueAtTime(0, at + TONE_SECONDS);
    gain.connect(audio.destination);
    const tone = audio.createOscillator();
    tone.frequency.value = TONE_HZ;
    tone.connect(gain);
    tone.start(at);
    tone.stop(at + TONE_SECONDS);
  } catch {
    // The device refused the sound: the announcement on screen still says that the time is up.
  }
}

/**
 * Vibrates and plays the tone for an end at `endedAt` (epoch ms), unless the page is hidden or the end is old at
 * `nowMs` (the caller's clock).
 */
export function signalEnd(endedAt: number, nowMs: number = Date.now()): void {
  if (document.visibilityState !== 'visible' || nowMs - endedAt > END_WINDOW_MS) return;
  // Read at the end, so the setting holds for a timer that was already running.
  if (!readRestAlert()) return;
  // Not every browser has it (iPhone); a refusal answers false and never throws.
  if (typeof navigator.vibrate === 'function') navigator.vibrate(VIBRATION_MS);
  playTone();
}
