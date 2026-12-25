// The story image of a day or a meal (Task 472, PT-1010; F-137 Share a day or meal as an image), drawn on a canvas on
// the device from the content of `dayStory` or `mealStory`: an excluded field has no item there, so it is not drawn.
// Nothing is uploaded or put in a URL, and no line is logged (QG-05, QG-08, EN-5). Text goes through t() and numbers
// through the ro-RO formatters (QG-07). Colours come from the theme tokens on the page, with system colours as the
// fallback, as in app/routes/summary-picture.ts. StoryScreen.tsx shows, shares and downloads
// the canvas (Task 473).
import { formatCivilDate, t } from '@reps/i18n';
import { measuredAmount } from '@reps/i18n/food-keys';
import { tStory } from '@reps/i18n/w2food';
import { formatAmount, type MacroKey, type StoryContent, type StoryItem } from '@reps/domain-food/model';
import { withoutText } from './NutrientTotals.tsx';
import { decimalText, energyText, entriesText } from './shared.ts';

// Story format: a portrait picture, 9 by 16; it grows downwards when the lines need more room, nothing is cut.
const WIDTH = 1080;
const MIN_HEIGHT = 1920;
const PAD = 72;
const TITLE_PX = 64;
const BODY_PX = 44;
const LINE_GAP = 1.5;

const MACRO_LINE_KEY = {
  carbohydrate: 'food.day.macros.carbohydrate',
  protein: 'food.day.macros.protein',
  fat: 'food.day.macros.fat',
} as const satisfies Record<MacroKey, string>;
const MACRO_NAME_KEY = {
  carbohydrate: 'nutrient.carbs',
  protein: 'nutrient.protein',
  fat: 'nutrient.fat',
} as const satisfies Record<MacroKey, string>;

/** The text of one item; a macro total some entries lack says so, an unknown one is never 0 (BR-008). */
function storyLine(item: StoryItem): string {
  switch (item.field) {
    case 'date':
      return formatCivilDate(item.date, 'long');
    case 'energy':
      return tStory('food.story.energy', { energy: energyText(item.energy, item.unit) });
    case 'entry_count':
      return entriesText(item.count);
    case 'food_names':
      return item.name ?? t('food.entry.unnamed');
    case 'portion':
      return tStory('food.story.portion', {
        portion: measuredAmount(decimalText(item.quantity), Number(item.quantity), item.measure),
      });
    default: {
      const { macro, total, entriesWithout } = item.line;
      if (total === null) return t('food.day.macros.unknown', { macro: t(MACRO_NAME_KEY[macro]) });
      const text = t(MACRO_LINE_KEY[macro], { amount: formatAmount(total) });
      return entriesWithout > 0
        ? `${text} (${t('food.day.macros.incomplete', { without: withoutText(entriesWithout) })})`
        : text;
    }
  }
}

/** The picture's title and lines as text, for the preview's accessible name. */
export const storyText = (content: StoryContent): string =>
  [storyTitle(content), ...content.items.map(storyLine)].join(', ');

export const storyTitle = (content: StoryContent): string =>
  tStory(content.kind === 'day' ? 'food.story.dayTitle' : 'food.story.mealTitle');

function token(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value === '' ? fallback : value;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const rows: string[] = [];
  let row = '';
  for (const word of text.split(' ')) {
    const next = row === '' ? word : `${row} ${word}`;
    if (row !== '' && ctx.measureText(next).width > maxWidth) {
      rows.push(row);
      row = word;
    } else {
      row = next;
    }
  }
  if (row !== '') rows.push(row);
  return rows;
}

/** Draws the story on a new canvas; `null` when the browser gives no 2D context. */
export function drawStoryPicture(content: StoryContent): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  const measure = canvas.getContext('2d');
  if (measure === null) return null;
  const font = token('--font-sans', 'sans-serif');
  const maxWidth = WIDTH - PAD * 2;
  measure.font = `${BODY_PX}px ${font}`;
  const rows = content.items.flatMap((item) => wrap(measure, storyLine(item), maxWidth));
  const height = Math.max(MIN_HEIGHT, Math.round(PAD * 2 + TITLE_PX * 1.4 + rows.length * BODY_PX * LINE_GAP));
  canvas.width = WIDTH;
  canvas.height = height;
  // Setting the size resets the context state, so it is read again.
  const ctx = canvas.getContext('2d');
  if (ctx === null) return null;
  ctx.fillStyle = token('--surface-100', 'Canvas');
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = token('--ink', 'CanvasText');
  ctx.textBaseline = 'top';
  ctx.font = `800 ${TITLE_PX}px ${font}`;
  ctx.fillText(storyTitle(content), PAD, PAD, maxWidth);
  let y = PAD + TITLE_PX * 1.4;
  ctx.font = `${BODY_PX}px ${font}`;
  for (const row of rows) {
    ctx.fillText(row, PAD, y, maxWidth); // a single word wider than the picture is narrowed, never cut
    y += BODY_PX * LINE_GAP;
  }
  return canvas;
}
