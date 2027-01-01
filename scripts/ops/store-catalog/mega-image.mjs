// Store catalog, Mega Image (docs/superpowers/specs/2027-01-01-store-catalog-import-design.md): one saved product page
// → one name-only catalog row. The page states no barcode, so `gtin` is always null. A value the page does not state
// stays null, never zero (BR-008). Pure: no network, no database.

export const SOURCE = 'mega_image';
const MAX_KCAL = 900;
const MAX_GRAMS = 100;
const NAME_MAX = 2000;

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Visible text of one HTML fragment: tags dropped, the common entities decoded, whitespace collapsed. */
export function textOf(html) {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (all, name) => {
      if (name[0] === '#') {
        const code = name[1].toLowerCase() === 'x' ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : all;
      }
      return ENTITIES[name.toLowerCase()] ?? all;
    })
    .replace(/\s+/g, ' ')
    .trim();
}

// A nutrition row: a label cell, then a value cell such as "540 kcal/100 g" or "6.7 g/100 g".
const CELL =
  /<t[dh][^>]*>([^<]*)<\/t[dh]>\s*<t[dh][^>]*>\s*([\d.,]+)\s*(kcal|g|kJ)\s*\/\s*100\s*(?:g|ml)\s*<\/t[dh]>/gi;

/** The per-100 g values the page states, by our field; a label it does not state is absent. */
export function nutrientsOf(html) {
  const out = {};
  for (const match of html.matchAll(CELL)) {
    const label = textOf(match[1]).toLowerCase();
    const value = Number(match[2].replace(',', '.'));
    if (!Number.isFinite(value) || value < 0) continue;
    const unit = match[3].toLowerCase();
    if (label === 'valoare energetica kcal' && unit === 'kcal') out.energy = value;
    else if (label === 'proteine' && unit === 'g') out.protein = value;
    else if (label === 'grasimi' && unit === 'g') out.fat = value;
    else if (label === 'glucide' && unit === 'g') out.carbohydrate = value;
  }
  return out;
}

const plain = (value) => (value === undefined ? null : String(Math.round(value * 1000) / 1000));

/**
 * One saved product page → `{ row }` for the catalog upsert, or `{ skip }` with the reason.
 * `url` is the page address; its numeric tail is the source code.
 */
export function mapMegaImagePage(html, url, fetchedAt) {
  const code = new URL(url).pathname.match(/\/p\/(\d+)\/?$/)?.[1];
  if (!code) return { skip: 'noCode' };
  const heading = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const name = heading ? textOf(heading[1]).slice(0, NAME_MAX) : '';
  if (!name) return { skip: 'noName' };
  const n = nutrientsOf(html);
  if (n.energy === undefined || n.energy > MAX_KCAL) return { skip: 'noEnergy' };
  const macro = (value) => (value === undefined || value > MAX_GRAMS ? undefined : value);
  return {
    row: {
      source: SOURCE,
      sourceCode: code,
      name,
      gtin: null,
      energyKcalPer100g: plain(n.energy),
      proteinPer100g: plain(macro(n.protein)),
      fatPer100g: plain(macro(n.fat)),
      carbohydratePer100g: plain(macro(n.carbohydrate)),
      fetchedAt,
    },
  };
}
