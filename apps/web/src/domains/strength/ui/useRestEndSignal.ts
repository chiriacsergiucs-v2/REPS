// The in-app signal at the end of a rest (Task 121, PF-103; owner answer to Question 97: sound or vibration only, while
// the app is open; no web push). The phone vibrates where the browser can (`navigator.vibrate`) and a short tone plays;
// the tone is made on the device, so there is no file and no request, and it carries no workout value. Both are extras
// to the visible countdown and its announcement: a browser that lacks or refuses them changes nothing else.
// The phone app has the same rule in apps/mobile/src/platform/rest-alerts.ts.
import { useEffect, useRef } from 'react';
import { readRestAlert } from '../../../platform/device-preferences.ts';

/** The signal is given only when the end is seen this soon after it happened: a late return to the app stays silent. */
export const REST_END_WINDOW_MS = 3000;
const VIBRATION_MS = [200, 100, 200];
const TONE_HZ = 880;
const TONE_SECONDS = 0.4;

let audio: AudioContext | null = null;

/** Called from the press that starts a rest: browsers let a page play sound only once a press has allowed it. */
export function prepareRestEndSound(): void {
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
    // The device refused the sound: the countdown and its announcement still say that the rest is over.
  }
}

/**
 * One signal per rest end while the page is visible. `endedAt` is the end instant (epoch ms) once the countdown is done,
 * else null (running, stopped or no rest); `nowMs` is the screen's clock.
 */
export function useRestEndSignal(endedAt: number | null, nowMs: number): void {
  const seen = useRef<number | null>(null);
  // After a reload no press has allowed sound yet: any press or key on the screen does, not only saving a set.
  useEffect(() => {
    document.addEventListener('pointerup', prepareRestEndSound, true);
    document.addEventListener('keydown', prepareRestEndSound, true);
    return () => {
      document.removeEventListener('pointerup', prepareRestEndSound, true);
      document.removeEventListener('keydown', prepareRestEndSound, true);
    };
  }, []);
  useEffect(() => {
    if (endedAt === null || seen.current === endedAt) return;
    seen.current = endedAt;
    if (document.visibilityState !== 'visible' || nowMs - endedAt > REST_END_WINDOW_MS) return;
    // Read at the end of the rest, so the setting holds for a rest that was already running.
    if (!readRestAlert()) return;
    // Not every browser has it (iPhone); a refusal answers false and never throws.
    if (typeof navigator.vibrate === 'function') navigator.vibrate(VIBRATION_MS);
    playTone();
  }, [endedAt, nowMs]);
}
