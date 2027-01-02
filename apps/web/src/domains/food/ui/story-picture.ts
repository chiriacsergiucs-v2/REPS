// The story image of a day or a meal (Task 472, PT-1010; F-137 Share a day or meal as an image), drawn on a canvas on
// the device from the content of `dayStory` or `mealStory`: an excluded field has no item there, so it is not drawn.
// Nothing is uploaded or put in a URL, and no line is logged (QG-05, QG-08, EN-5). Text goes through t() and numbers
// through the ro-RO formatters (QG-07). Colours come from the theme tokens on the page, with system colours as the
// fallback, as in app/routes/summary-picture.ts. StoryScreen.tsx shows, shares and downloads
// the canvas (Task 473).
import { cssToken, wrapCanvasText } from '../../../ui-kit/index.ts';
import { energyText, storyFoodEnergy, storyLine } from '@reps/app-core/food';
import { t } from '@reps/i18n';
import { tStory } from '@reps/i18n/w2food';
import type { StoryContent } from '@reps/domain-food/model';

// The drawn format: a portrait picture, 4 by 5, in HD. Many lines are written smaller; past the smallest size it grows
// downwards, nothing is cut.
const WIDTH = 1080;
export const STORY_HEIGHT = 1350;
const MIN_BODY_PX = 32;
const PAD = 64;
const INSET = 48;
const TITLE_PX = 56;
const BODY_PX = 44;
const ENERGY_PX = 96;
const PILL_PX = 40;
const PILL_H = 84;
const LINE_GAP = 1.5;
const DOTS = ['--brand', '--fresh', '--accent'] as const;

/** The picture's title and lines as text, for the preview's accessible name. */
export const storyText = (content: StoryContent): string =>
  [
    storyTitle(content),
    ...content.items.map((item) => [storyLine(item), storyFoodEnergy(item)].filter(Boolean).join(' ')),
  ].join(', ');

export const storyTitle = (content: StoryContent): string =>
  tStory(content.kind === 'day' ? 'food.story.dayTitle' : 'food.story.mealTitle');

/** A filled rounded box; square where the browser has no `roundRect`. */
function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  if (!('roundRect' in ctx)) {
    (ctx as CanvasRenderingContext2D).fillRect(x, y, w, h);
    return;
  }
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

/** The soft wash behind the cards. */
function wash(ctx: CanvasRenderingContext2D, height: number): void {
  ctx.fillStyle = cssToken('--surface-100', 'Canvas');
  ctx.fillRect(0, 0, WIDTH, height);
  if (!('createLinearGradient' in ctx)) return;
  const gradient = (ctx as CanvasRenderingContext2D).createLinearGradient(0, 0, WIDTH, height);
  gradient.addColorStop(0, cssToken('--brand', 'Highlight'));
  gradient.addColorStop(0.5, cssToken('--fresh', 'Highlight'));
  gradient.addColorStop(1, cssToken('--accent', 'Highlight'));
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, WIDTH, height);
  ctx.globalAlpha = 1;
}

/**
 * Draws the story on a new canvas: the wordmark and the date on a soft wash, a card of energy and totals, a card of food
 * names. `null` when the browser gives no 2D context.
 */
export function drawStoryPicture(content: StoryContent): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas');
  const measure = canvas.getContext('2d');
  if (measure === null) return null;
  const font = cssToken('--font-sans', 'sans-serif');
  const cardWidth = WIDTH - PAD * 2;
  const inner = cardWidth - INSET * 2;
  const date = content.items.find((item) => item.field === 'date');
  const energies = content.items.filter((item) => item.field === 'energy');
  const names = content.items.filter((item) => item.field === 'food_names');
  const others = content.items.filter((item) => !['date', 'energy', 'food_names'].includes(item.field));

  const layout = (size: number) => {
    measure.font = `${size}px ${font}`;
    const facts = others.length > 0 ? wrapCanvasText(measure, others.map(storyLine).join(' • '), inner) : [];
    // The names wrap short of the widest energy, which stands at the end of their first row.
    const energyWidth = Math.max(
      0,
      ...names.map((item) => (storyFoodEnergy(item) ? measure.measureText(storyFoodEnergy(item)).width + size : 0)),
    );
    const list = names.map((item) => wrapCanvasText(measure, storyLine(item), inner - size - energyWidth));
    const row = size * LINE_GAP;
    const energyHeight = energies.length * ENERGY_PX * 1.2;
    const divider = energies.length > 0 && facts.length > 0 ? INSET / 2 : 0;
    const totals = energyHeight + divider + facts.length * row;
    const totalsHeight = totals > 0 ? totals + INSET * 2 : 0;
    const listHeight = list.length > 0 ? list.flat().length * row + INSET * 2 : 0;
    const top = PAD + PILL_H + INSET + TITLE_PX * 1.4;
    const needed = Math.round(
      top + [totalsHeight, listHeight].reduce((sum, h) => sum + (h > 0 ? h + INSET / 2 : 0), 0) + PAD,
    );
    return { size, row, facts, list, energyWidth, energyHeight, divider, totalsHeight, listHeight, top, needed };
  };
  let body = layout(BODY_PX);
  while (body.needed > STORY_HEIGHT && body.size > MIN_BODY_PX) body = layout(body.size - 2);
  const { size, row, facts, list, energyWidth, energyHeight, divider, totalsHeight, listHeight, top, needed } = body;
  const height = Math.max(STORY_HEIGHT, needed);
  canvas.width = WIDTH;
  canvas.height = height;
  // Setting the size resets the context state, so it is read again.
  const ctx = canvas.getContext('2d');
  if (ctx === null) return null;
  const ink = cssToken('--ink', 'CanvasText');
  const muted = cssToken('--muted', 'GrayText');
  const strong = cssToken('--focus', 'LinkText');
  const card = cssToken('--surface-200', 'Canvas');
  wash(ctx, height);
  ctx.textBaseline = 'top';

  const pill = (text: string, right: boolean, colour: string): void => {
    ctx.font = `700 ${PILL_PX}px ${font}`;
    const width = ctx.measureText(text).width + INSET * 1.5;
    const x = right ? WIDTH - PAD - width : PAD;
    ctx.fillStyle = card;
    box(ctx, x, PAD, width, PILL_H, PILL_H / 2);
    ctx.fillStyle = colour;
    ctx.fillText(text, x + INSET * 0.75, PAD + (PILL_H - PILL_PX) / 2);
  };
  pill(t('shell.wordmark'), false, strong);
  if (date) pill(storyLine(date), true, ink);

  ctx.fillStyle = ink;
  ctx.font = `800 ${TITLE_PX}px ${font}`;
  ctx.fillText(storyTitle(content), PAD, PAD + PILL_H + INSET, cardWidth);

  let y = top;
  if (totalsHeight > 0) {
    ctx.fillStyle = card;
    box(ctx, PAD, y, cardWidth, totalsHeight, INSET);
    let line = y + INSET;
    ctx.textAlign = 'right';
    ctx.fillStyle = strong;
    ctx.font = `800 ${ENERGY_PX}px ${font}`;
    for (const item of energies) {
      ctx.fillText(energyText(item.energy, item.unit), WIDTH - PAD - INSET, line, inner * 0.7);
      line += ENERGY_PX * 1.2;
    }
    ctx.textAlign = 'left';
    if (energies.length > 0) {
      ctx.fillStyle = muted;
      ctx.font = `${size}px ${font}`;
      ctx.fillText(tStory('food.story.field.energy'), PAD + INSET, y + INSET + ENERGY_PX - size, inner * 0.3);
    }
    line = y + INSET + energyHeight;
    if (divider > 0) {
      ctx.fillStyle = muted;
      ctx.globalAlpha = 0.25;
      ctx.fillRect(PAD + INSET, line, inner, 2);
      ctx.globalAlpha = 1;
      line += divider;
    }
    ctx.fillStyle = ink;
    ctx.font = `${size}px ${font}`;
    for (const text of facts) {
      ctx.fillText(text, PAD + INSET, line, inner); // a single word wider than the card is narrowed, never cut
      line += row;
    }
    y += totalsHeight + INSET / 2;
  }
  if (listHeight > 0) {
    ctx.fillStyle = card;
    box(ctx, PAD, y, cardWidth, listHeight, INSET);
    let line = y + INSET;
    ctx.font = `${size}px ${font}`;
    list.forEach((rows, i) => {
      ctx.fillStyle = cssToken(DOTS[i % DOTS.length] ?? '--brand', 'Highlight');
      box(ctx, PAD + INSET, line + size * 0.3, size * 0.4, size * 0.4, size * 0.2);
      const energy = names[i] ? storyFoodEnergy(names[i]) : '';
      if (energy) {
        ctx.fillStyle = muted;
        ctx.textAlign = 'right';
        ctx.fillText(energy, WIDTH - PAD - INSET, line, inner * 0.4);
        ctx.textAlign = 'left';
      }
      ctx.fillStyle = ink;
      for (const text of rows) {
        ctx.fillText(text, PAD + INSET + size, line, inner - size - energyWidth);
        line += row;
      }
    });
  }
  return canvas;
}
