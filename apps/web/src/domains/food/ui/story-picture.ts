// The story image of a day or a meal (Task 472, PT-1010; F-137 Share a day or meal as an image), drawn on a canvas on
// the device from the content of `dayStory` or `mealStory`: an excluded field has no item there, so it is not drawn.
// Nothing is uploaded or put in a URL, and no line is logged (QG-05, QG-08, EN-5). Text goes through t() and numbers
// through the ro-RO formatters (QG-07). Colours come from the theme tokens on the page, with system colours as the
// fallback, as in app/routes/summary-picture.ts. StoryScreen.tsx shows, shares and downloads
// the canvas (Task 473).
import { cssToken, wrapCanvasText } from '../../../ui-kit/index.ts';
import { storyLine } from '@reps/app-core/food';
import { tStory } from '@reps/i18n/w2food';
import type { StoryContent } from '@reps/domain-food/model';

// The drawn format: a portrait picture, 4 by 5, in HD. Many lines are written smaller; past the smallest size it grows
// downwards, nothing is cut.
const WIDTH = 1080;
export const STORY_HEIGHT = 1350;
const MIN_BODY_PX = 40;
const PAD = 72;
const TITLE_PX = 96;
const BODY_PX = 64;
const LINE_GAP = 1.5;

/** The picture's title and lines as text, for the preview's accessible name. */
export const storyText = (content: StoryContent): string =>
  [storyTitle(content), ...content.items.map(storyLine)].join(', ');

export const storyTitle = (content: StoryContent): string =>
  tStory(content.kind === 'day' ? 'food.story.dayTitle' : 'food.story.mealTitle');

/** Draws the story on a new canvas; `null` when the browser gives no 2D context. */
export function drawStoryPicture(content: StoryContent): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  const measure = canvas.getContext('2d');
  if (measure === null) return null;
  const font = cssToken('--font-sans', 'sans-serif');
  const maxWidth = WIDTH - PAD * 2;
  const layout = (size: number) => {
    measure.font = `${size}px ${font}`;
    const rows = content.items.flatMap((item) => wrapCanvasText(measure, storyLine(item), maxWidth));
    return { size, rows, needed: Math.round(PAD * 2 + TITLE_PX * 1.4 + rows.length * size * LINE_GAP) };
  };
  let body = layout(BODY_PX);
  while (body.needed > STORY_HEIGHT && body.size > MIN_BODY_PX) body = layout(body.size - 4);
  const { rows } = body;
  const height = Math.max(STORY_HEIGHT, body.needed);
  canvas.width = WIDTH;
  canvas.height = height;
  // Setting the size resets the context state, so it is read again.
  const ctx = canvas.getContext('2d');
  if (ctx === null) return null;
  ctx.fillStyle = cssToken('--surface-100', 'Canvas');
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.fillStyle = cssToken('--ink', 'CanvasText');
  ctx.textBaseline = 'top';
  ctx.font = `800 ${TITLE_PX}px ${font}`;
  ctx.fillText(storyTitle(content), PAD, PAD, maxWidth);
  let y = PAD + TITLE_PX * 1.4;
  ctx.font = `${body.size}px ${font}`;
  for (const row of rows) {
    ctx.fillText(row, PAD, y, maxWidth); // a single word wider than the picture is narrowed, never cut
    y += body.size * LINE_GAP;
  }
  return canvas;
}
