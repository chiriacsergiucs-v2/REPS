// Preferences kept in localStorage, shared by the screen that writes one and whoever reads it (and sign-out).

/** The chosen training place (F-052, SCR-110): an id of the person's own, removed at sign-out. */
export const trainingPlaceKey = (accountId: string): string => `reps.trainingPlace.${accountId}`;

const REST_ALERT_KEY = 'reps.restAlert';

/** The end-of-rest signal (Task 121), a device setting: on unless it was switched off here. */
export function readRestAlert(): boolean {
  try {
    return globalThis.localStorage?.getItem(REST_ALERT_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function saveRestAlert(on: boolean): void {
  try {
    globalThis.localStorage?.setItem(REST_ALERT_KEY, on ? 'on' : 'off');
  } catch {
    // Storage full or blocked: nothing is stored and the signal stays on.
  }
}
