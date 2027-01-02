// SCR-114 share a day or meal as an image (Task 473, F-137) at 390 and 1280 px: the default and the saved choice, save
// on change, share where files can be shared and download otherwise, the consent gate and the day view's link. jsdom has
// no canvas, so `getContext` records what is drawn and `toBlob` returns a PNG blob (as scr-063-picture.test.tsx).
import { act, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tStory } from '@reps/i18n/w2food';
import { ok } from '@reps/shared/result';
import { foodMealSlots, foodStorySettings, type StorySettings } from '@reps/domain-food';
import { fakeFood, OWNER } from '../fakes/food.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS, type Width } from '../setup.tsx';
import '../modules/food.ts';
import '../modules/identity.ts';

const ROUTE = '/partajare?data=2026-12-08';
const NAME = 'Iaurt cu miere';

const drawn: string[] = [];
const downloads: string[] = [];
const sent: { excludedFields: ReadonlyArray<string>; baseRevision: number | null }[] = [];

function setShare(share: unknown, canShare: unknown): void {
  Object.defineProperty(navigator, 'share', { configurable: true, writable: true, value: share });
  Object.defineProperty(navigator, 'canShare', { configurable: true, writable: true, value: canShare });
}

function saved(row: StorySettings | null) {
  return vi.spyOn(foodStorySettings, 'getStorySettings').mockImplementation(async () => ok(row));
}

beforeEach(() => {
  drawn.length = 0;
  downloads.length = 0;
  sent.length = 0;
  const context = {
    font: '',
    fillStyle: '',
    textBaseline: '',
    measureText: (text: string) => ({ width: text.length * 10 }),
    fillRect: () => undefined,
    fillText: (text: string) => void drawn.push(text),
  };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) =>
    callback(new Blob(['png-bytes'], { type: 'image/png' })),
  );
  URL.createObjectURL = vi.fn(() => 'blob:story');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push(this.download);
  });
  vi.spyOn(foodMealSlots, 'listMealSlots').mockImplementation(async () => ok([]));
  vi.spyOn(foodStorySettings, 'saveStorySettings').mockImplementation(async (input) => {
    sent.push(input);
    return ok({ excludedFields: [...input.excludedFields], revision: sent.length });
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'canShare');
});

function seeded() {
  const food = fakeFood();
  food.seed({ journalDate: '2026-12-08', energyValue: '150', foodName: NAME, clientId: OWNER });
  return food;
}

const open = (width: Width, route = ROUTE) => renderApp({ route, width, account: CLIENT, data: { food: seeded() } });
const preview = () => screen.findByRole('img');
const field = (name: 'food_names' | 'energy') =>
  screen.getByRole<HTMLInputElement>('checkbox', { name: tStory(`food.story.field.${name}`) });
const downloadButton = () => screen.findByRole('button', { name: tStory('food.story.download') });
const shareButton = () => screen.queryByRole('button', { name: tStory('food.story.share') });

describe.each(WIDTHS)('SCR-114 at %i px', (width) => {
  test('with no saved row the food names are left out of the picture', async () => {
    saved(null);
    open(width);
    const image = await preview();
    expect(image.getAttribute('aria-label')).not.toContain(NAME);
    expect(field('food_names').checked).toBe(false);
    expect(field('energy').checked).toBe(true);
    expect(drawn.join('\n')).not.toContain(NAME);
    expectHeadingOutline();
  });

  test('a saved empty choice shows the food names', async () => {
    saved({ excludedFields: [], revision: 3 });
    open(width);
    const image = await preview();
    await waitFor(() => expect(image.getAttribute('aria-label')).toContain(NAME));
    expect(field('food_names').checked).toBe(true);
    expect(drawn.join('\n')).toContain(NAME);
  });

  test('nothing is drawn before the saved choice is read', async () => {
    let answer = (): void => undefined;
    const gate = new Promise<void>((resolve) => (answer = resolve));
    const read = vi.spyOn(foodStorySettings, 'getStorySettings').mockImplementation(async () => {
      await gate;
      return ok({ excludedFields: ['energy'], revision: 1 });
    });
    open(width);
    await waitFor(() => expect(read).toHaveBeenCalled());
    await act(() => new Promise((resolve) => setTimeout(resolve, 30)));
    expect(screen.queryByRole('img')).toBeNull();
    expect(drawn).toEqual([]);

    await act(async () => answer());

    await preview();
    expect(field('energy').checked).toBe(false);
  });

  test('each change is saved on the revision the last save answered', async () => {
    saved(null);
    const { user } = open(width);
    await preview();
    await user.click(field('food_names'));
    await waitFor(() => expect(sent).toEqual([{ excludedFields: [], baseRevision: null }]));
    expect((await preview()).getAttribute('aria-label')).toContain(NAME);
    await user.click(field('energy'));
    await waitFor(() => expect(sent[1]).toEqual({ excludedFields: ['energy'], baseRevision: 1 }));
  });

  test('where files can be shared the PNG goes to the share sheet, with a download beside it', async () => {
    saved(null);
    const share = vi.fn<(data: ShareData) => Promise<void>>(async () => undefined);
    setShare(share, () => true);
    const { user } = open(width);
    await downloadButton();
    await user.click(screen.getByRole('button', { name: tStory('food.story.share') }));
    expect(share).toHaveBeenCalledTimes(1);
    expect(share.mock.calls[0]?.[0].files?.[0]?.type).toBe('image/png');
    expect(downloads).toEqual([]);
    await user.click(await downloadButton());
    expect(downloads).toEqual(['reps.png']);
  });

  test('where files cannot be shared only the download is offered', async () => {
    saved(null);
    setShare(
      vi.fn(async () => undefined),
      () => false,
    );
    const { user } = open(width);
    const download = await downloadButton();
    expect(shareButton()).toBeNull();
    await user.click(download);
    expect(downloads).toEqual(['reps.png']);
    expect(await screen.findByText(tStory('food.story.downloaded'))).toBeTruthy();
  });

  test('without health consent the consent step opens and no choice is read', async () => {
    const read = saved(null);
    renderApp({ route: ROUTE, width, account: CLIENT, data: { identity: fakeIdentity({ consent: 'none' }) } });
    expect(await screen.findByRole('heading', { level: 1, name: t('consent.title') })).toBeTruthy();
    expect(read).not.toHaveBeenCalled();
  });

  test('the day view links to the picture of its date', async () => {
    open(width, '/mancare');
    const link = await screen.findByRole('link', { name: tStory('food.story.open') });
    expect(link.getAttribute('href')).toMatch(/\/partajare\?data=2026-12-08$/);
  });
});

describe('one way back (UI audit 2027-01-01)', () => {
  test('the share screen draws no second link to the food day', async () => {
    saved(null);
    renderApp({ route: ROUTE, account: CLIENT, data: { food: fakeFood() } });
    await screen.findByRole('heading', { level: 1, name: tStory('food.story.screenTitle') });
    expect(within(screen.getByRole('main')).queryByRole('link', { name: t('food.day.title') })).toBeNull();
  });
});
