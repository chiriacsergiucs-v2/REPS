// Renders the bare app with the in-memory strength fake as `AppData.strength`. The zone is fixed to Europe/Bucharest
// (D-334 vectors); `save` captures the SCR-055 export file. Unless a test passes its own, `AppData.transfer` is a
// transfer fake that reads this strength fake (the SCR-055 session list and export, G-038).
import { cleanup, screen } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { t } from '../../../src/platform/i18n/index.ts';
import type { SaveFile } from '../../../src/domains/transfer/index.ts';
import type { IanaZone } from '../../../src/shared/time.ts';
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

/** Opens the menu of the nth set (1-based, SCR-021 and SCR-022) and chooses "Editează setul" or "Șterge setul". */
export async function setMenuAction(
  user: UserEvent,
  n: number,
  action: 'active.editSet' | 'active.deleteSet',
): Promise<void> {
  await user.click(await screen.findByRole('button', { name: t('set.menu', { n: String(n) }) }));
  await user.click(await screen.findByRole('menuitem', { name: t(action) }));
}

/** Opens the title menu of SCR-022 and chooses "Șterge antrenamentul". */
export async function deleteSessionFromMenu(user: UserEvent): Promise<void> {
  await user.click(await screen.findByRole('button', { name: t('session.menu') }));
  await user.click(await screen.findByRole('menuitem', { name: t('session.delete') }));
}
