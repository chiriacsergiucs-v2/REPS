// The chosen training place (F-052, SCR-110; web: apps/web/src/platform/device-preferences.ts). A display preference:
// its id is kept per account on this device and never sent. A storage that fails holds no choice (an expected platform
// answer: nothing throws).
import AsyncStorage from '@react-native-async-storage/async-storage';

const key = (accountId: string) => `reps.trainingPlace.${accountId}`;

export async function readChosenPlace(accountId: string): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(key(accountId));
  } catch {
    return null;
  }
}

export async function saveChosenPlace(accountId: string, id: string | null): Promise<void> {
  try {
    if (id === null) await AsyncStorage.removeItem(key(accountId));
    else await AsyncStorage.setItem(key(accountId), id);
  } catch {
    // The choice holds for this visit only.
  }
}
