// What the pictures drawn on a canvas share: the page's theme token as a drawing value, and text cut into rows.

/** The theme token's value on the page, so both themes and any later accent follow; `fallback` when it is not set. */
export function cssToken(name: string, fallback: string): string {
  const value = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return value === '' ? fallback : value;
}

/** The text in rows no wider than `maxWidth` in the context's font; one word wider than that keeps its own row. */
export function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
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
