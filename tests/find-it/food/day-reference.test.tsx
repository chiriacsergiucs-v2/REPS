// Task 933: the day reference section reads nothing until opened, presets nothing, credits EFSA, and keeps age and sex on
// this device.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { tFoodExtras } from '@reps/i18n/food-extras';
import type { AccountId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { foodData, foodReferenceReads, type FoodEntry } from '@reps/domain-food';
import { DayReference } from '../../../apps/web/src/domains/food/ui/DayReference.tsx';
import type { FoodContext } from '../../../apps/web/src/domains/food/ui/shared.ts';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';

const A = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const entries = [{ id: 'e1', revision: 1, catalogProductId: null }] as unknown as FoodEntry[];
const context = { accountId: A } as unknown as FoodContext;
const shown = () => render(<DayReference {...context} date={'2026-12-08' as never} entries={entries} reloadKey={0} />);
const open = () => userEvent.click(screen.getByText(tFoodExtras('food.drv.title')));

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
  vi.spyOn(foodReferenceReads, 'readReferenceRows').mockResolvedValue(ok([]));
  vi.spyOn(foodReferenceReads, 'readMicronutrients').mockResolvedValue(ok(new Map()));
  vi.spyOn(foodData, 'getDayNutrients').mockResolvedValue(ok({ lines: [] } as never));
});
afterEach(async () => {
  cleanup();
  vi.restoreAllMocks();
  await closeDeviceStore();
});

describe('the day reference section', () => {
  test('reads nothing until opened, then presets nothing and credits EFSA', async () => {
    shown();
    expect(foodReferenceReads.readReferenceRows).not.toHaveBeenCalled();
    await open();
    expect(await screen.findByText(tFoodExtras('food.drv.source'))).toBeTruthy();
    expect((screen.getByRole('textbox', { name: tFoodExtras('food.drv.age') }) as HTMLInputElement).value).toBe('');
    expect(screen.queryAllByRole('radio', { checked: true })).toHaveLength(0);
  });

  test('a failed read offers a retry and draws no totals', async () => {
    vi.spyOn(foodReferenceReads, 'readReferenceRows').mockResolvedValueOnce(err({ kind: 'offline' } as never));
    shown();
    await open();
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText(tFoodExtras('food.drv.source'))).toBeNull();
  });

  test('the typed age is kept on this device and can be forgotten', async () => {
    shown();
    await open();
    await userEvent.type(await screen.findByRole('textbox', { name: tFoodExtras('food.drv.age') }), '30');
    await waitFor(async () => expect(await foodReferenceReads.readProfile(A)).toEqual(ok({ age: 30, sex: null })));
    await foodReferenceReads.forgetProfile(A);
    expect(await foodReferenceReads.readProfile(A)).toEqual(ok({ age: null, sex: null }));
  });
});
