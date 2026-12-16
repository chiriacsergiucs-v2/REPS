// Renders the bare app with the in-memory strength fake as `AppData.strength`. The zone is fixed to Europe/Bucharest
// (D-334 vectors); `save` captures the SCR-055 export file. Unless a test passes its own, `AppData.transfer` is a
// transfer fake that reads this strength fake (the SCR-055 session list and export, G-038).
import { cleanup } from '@testing-library/react';
import type { SaveFile } from '../../../apps/web/src/domains/transfer/index.ts';
import type { IanaZone } from '../../../apps/web/src/shared/time.ts';
import type { FakeStrength } from '../fakes/strength.ts';
import { fakeTransfer } from '../fakes/transfer.ts';
import { CLIENT, expectAccessible, renderApp, type RenderAppOptions } from '../setup.tsx';

export const ZONE = 'Europe/Bucharest' as IanaZone;

export function renderStrength(options: RenderAppOptions & { strength: FakeStrength; save?: SaveFile }) {
  const { strength, save, ...rest } = options;
  return renderApp({
    account: CLIENT,
    ...rest,
    data: {
      ...rest.data,
      strength,
      transfer: rest.data?.transfer ?? fakeTransfer(strength),
      zone: ZONE,
      ...(save ? { saveFile: save } : {}),
    },
  });
}

/** Unmounts and lets a closing dialog's history step land (it would otherwise move the next test's route). */
export async function resetStrength(): Promise<void> {
  try {
    await expectAccessible(); // layer A before the unmount
  } finally {
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 30));
  }
}

export function setOnline(online: boolean): void {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
}

export const appPath = (): string => `${window.location.pathname}${window.location.search}`;
