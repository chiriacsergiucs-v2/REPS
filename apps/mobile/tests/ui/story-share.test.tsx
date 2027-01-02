// D-729 catch-up for Task 909: SCR-114 /food/share on the phone. An excluded field is not in the captured view; food
// names are left out with no saved row; a stale revision keeps every exclusion; the picture is shared as a file. The
// consent step for this route is in catchup-app-layout.test.tsx, the .png removal at sign-out in
// tests/transfer/catchup-app-files.test.tsx.
import { formatCivilDate, t } from '@reps/i18n';
import { tStory } from '@reps/i18n/w2food';
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native';
import { capturedTexts } from './captured.ts';
import { ACCOUNT_ID, err, fakeIdentity, ok, renderInSession, session } from './harness.tsx';
import { DAY, focusAgain, foodDay, ports, resetFakes, state } from './catchup-food-mocks.ts';

jest.mock('expo-router', () => jest.requireActual('./catchup-food-mocks.ts').expoRouter());
jest.mock('../../src/platform/network.ts', () => {
  const { state } = jest.requireActual('./catchup-food-mocks.ts');
  return { useOnline: () => state.online, isOnline: () => state.online };
});
let mockIds = 0;
jest.mock('../../src/platform/commands.ts', () => ({
  newOperationId: () => `22222222-2222-4222-8222-${String(++mockIds).padStart(12, '0')}`,
  checkClientVersion: jest.fn(async () => ({ ok: true, value: { supported: true } })),
}));
jest.mock('../../src/features/transfer/resend.ts', () => ({ resendAndKeep: jest.fn(async () => undefined) }));
jest.mock('@reps/domain-transfer', () => ({
  transferData: {
    purgeImportRecordsExcept: jest.fn(async () => undefined),
    readSentImport: jest.fn(async () => ({ ok: true, value: null })),
    discardImportDraft: jest.fn(async () => undefined),
    discardSentImport: jest.fn(async () => undefined),
  },
  clearImportSession: jest.fn(),
}));
const mockSettings = { getStorySettings: jest.fn(), saveStorySettings: jest.fn() };
jest.mock('@reps/domain-food', () => ({
  ...jest.requireActual('./catchup-food-mocks.ts').domainFood(jest.requireActual('@reps/domain-food')),
  foodStorySettings: {
    getStorySettings: (...args: unknown[]) => mockSettings.getStorySettings(...args),
    saveStorySettings: (...args: unknown[]) => mockSettings.saveStorySettings(...args),
  },
}));
jest.mock('expo-sharing', () => ({ isAvailableAsync: jest.fn(), shareAsync: jest.fn() }));
const mockWritten: { uri: string; data: string }[] = [];
jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(dir: { uri: string }, name: string) {
      this.uri = `${dir.uri}/${name}`;
    }
    create(): void {}
    writeSync(data: string): void {
      mockWritten.push({ uri: this.uri, data });
    }
  },
  Paths: { cache: { uri: 'file:///cache' } },
}));

import Route from '../../app/(app)/food/share.tsx';

const sharing = jest.requireMock<{ isAvailableAsync: jest.Mock; shareAsync: jest.Mock }>('expo-sharing');
const captureRef = jest.requireMock<{ captureRef: jest.Mock }>('react-native-view-shot').captureRef;
let captured: string[] = [];
const date = () => formatCivilDate(DAY as never, 'long');
const saved = (excludedFields: string[], revision: number) => ({ excludedFields, revision });

beforeEach(() => {
  resetFakes();
  mockWritten.length = 0;
  captured = [];
  state.params = { date: DAY };
  captureRef.mockReset().mockImplementation(async (view) => {
    captured = capturedTexts(view);
    return 'UE5H';
  });
  sharing.isAvailableAsync.mockResolvedValue(true);
  sharing.shareAsync.mockResolvedValue(undefined);
  ports.foodData.getFoodDay = jest.fn(async () => ok(foodDay()));
  ports.foodData.getDayMacros = jest.fn(async () => ok({ journalDate: DAY, lines: [] }));
  ports.foodMealSlots.listMealSlots = jest.fn(async () => ok([]));
  mockSettings.getStorySettings.mockReset().mockResolvedValue(ok(null));
  mockSettings.saveStorySettings.mockReset().mockResolvedValue(ok({ revision: 1 }));
});

const box = (field: string) =>
  screen.getByRole('checkbox', { name: tStory(`food.story.field.${field}` as 'food.story.field.date') });
const checked = (field: string) => box(field).props.accessibilityState.checked as boolean;
const toggle = (field: string) => act(async () => fireEvent.press(box(field)));
const open = async () => {
  await renderInSession(<Route />, fakeIdentity({ restoreSession: async () => ok(session) }));
  await screen.findByRole('button', { name: tStory('food.story.share') });
};
/** The texts inside the view handed to the capture. */
const picture = async () => {
  captured = [];
  await act(async () => fireEvent.press(screen.getByRole('button', { name: tStory('food.story.share') })));
  return captured.join('\n');
};
const sentFields = (call: number) =>
  (mockSettings.saveStorySettings.mock.calls[call]?.[0] as { excludedFields: string[] }).excludedFields.sort();

describe('Task 909: the picture', () => {
  it('leaves food names out with no saved row, and reads the day of the route', async () => {
    await open();
    expect(ports.foodData.getFoodDay).toHaveBeenCalledWith({ date: DAY, accountId: ACCOUNT_ID });
    expect(checked('food_names')).toBe(false);
    expect(checked('date')).toBe(true);
    const text = await picture();
    expect(text).toContain(tStory('food.story.dayTitle'));
    expect(text).toContain(date());
    expect(text).not.toContain('Iaurt');
  });

  it('a saved choice wins: shown fields are drawn, excluded ones are not in the captured view', async () => {
    mockSettings.getStorySettings.mockResolvedValue(ok(saved(['date'], 3)));
    await open();
    expect(checked('food_names')).toBe(true);
    expect(checked('date')).toBe(false);
    const text = await picture();
    expect(text).toContain('Iaurt');
    expect(text).not.toContain(date());
    expect(mockSettings.saveStorySettings).not.toHaveBeenCalled();
  });

  it('unticking a field takes it out of the view and saves only the field names on the read revision', async () => {
    mockSettings.getStorySettings.mockResolvedValue(ok(saved([], 3)));
    mockSettings.saveStorySettings.mockResolvedValue(ok({ revision: 4 }));
    await open();
    expect(await picture()).toContain('120');
    await toggle('energy');
    expect(await picture()).not.toContain('120');
    expect(mockSettings.saveStorySettings.mock.calls[0]?.[0]).toEqual({ excludedFields: ['energy'], baseRevision: 3 });
  });

  it('the meal picture keeps the exclusions too', async () => {
    await open();
    await act(async () => fireEvent.press(screen.getByRole('radio', { name: tStory('food.story.kind.meal') })));
    const text = await picture();
    expect(text).toContain(tStory('food.story.mealTitle'));
    expect(text).toContain('120');
    expect(text).not.toContain('Iaurt');
  });

  it('hands the captured picture to the share sheet as a .png file in the cache', async () => {
    await open();
    await picture();
    expect(captureRef.mock.calls[0]?.[1]).toEqual(expect.objectContaining({ format: 'png', result: 'base64' }));
    expect(mockWritten).toEqual([{ uri: 'file:///cache/reps.png', data: 'UE5H' }]);
    expect(sharing.shareAsync).toHaveBeenCalledWith(
      'file:///cache/reps.png',
      expect.objectContaining({ mimeType: 'image/png' }),
    );
  });

  it('a failed share shows the message', async () => {
    const log = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    sharing.shareAsync.mockRejectedValue(new Error('x'));
    await open();
    await picture();
    expect(screen.getByText(t('weekly.picture.failed'))).toBeTruthy();
    log.mockRestore();
  });
});

describe('Task 909: revision conflicts', () => {
  it('a stale revision keeps every exclusion and saves their union on the current revision', async () => {
    mockSettings.saveStorySettings
      .mockResolvedValueOnce(err({ kind: 'stale_revision', current: saved(['date'], 5), currentRevision: 5 }))
      .mockResolvedValue(ok({ revision: 6 }));
    await open();
    await toggle('energy');
    await waitFor(() => expect(mockSettings.saveStorySettings).toHaveBeenCalledTimes(2));
    expect(sentFields(1)).toEqual(['date', 'energy', 'food_names']);
    expect(mockSettings.saveStorySettings.mock.calls[1]?.[0]).toEqual(expect.objectContaining({ baseRevision: 5 }));
    for (const field of ['date', 'energy', 'food_names']) expect(checked(field)).toBe(false);
    expect(screen.getByText(tStory('food.story.changed'))).toBeTruthy();
    const text = await picture();
    expect(text).not.toContain(date());
    expect(text).not.toContain('120');
    expect(text).not.toContain('Iaurt');
  });

  it('after an unconfirmed save, reads again and keeps a change made elsewhere', async () => {
    mockSettings.getStorySettings.mockResolvedValueOnce(ok(null)).mockResolvedValue(ok(saved(['date'], 5)));
    mockSettings.saveStorySettings
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok({ revision: 6 }));
    await open();
    await toggle('energy');
    expect(screen.getByRole('alert')).toBeTruthy();
    await toggle('entry_count');
    await waitFor(() => expect(mockSettings.saveStorySettings).toHaveBeenCalledTimes(2));
    expect(sentFields(1)).toEqual(['date', 'energy', 'entry_count', 'food_names']);
    expect(mockSettings.saveStorySettings.mock.calls[1]?.[0]).toEqual(expect.objectContaining({ baseRevision: 5 }));
    expect(checked('date')).toBe(false);
  });

  it('a newer choice read on focus replaces a saved one', async () => {
    mockSettings.getStorySettings.mockResolvedValueOnce(ok(saved([], 2))).mockResolvedValue(ok(saved(['date'], 3)));
    await open();
    expect(checked('date')).toBe(true);
    await focusAgain();
    await waitFor(() => expect(checked('date')).toBe(false));
    expect(await picture()).not.toContain(date());
  });

  it('offline, keeps the choice in the picture and says it is not saved', async () => {
    state.online = false;
    await open();
    await toggle('date');
    expect(mockSettings.saveStorySettings).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(`${t('error.offlineWrite')} ${tStory('food.story.notSaved')}`);
    expect(await picture()).not.toContain(date());
  });
});
