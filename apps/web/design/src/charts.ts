// Chart colors are chosen by measuring, not by hue offsets: distance in OKLab (×100) between
// colors, both as seen normally and under simulated protanopia and deuteranopia (Machado 2009).
type Lab = [number, number, number];
type Mode = 'light' | 'dark';
/** A color as seen normally, with protanopia and with deuteranopia. */
type Views = [Lab, Lab, Lab];
type Triple = [number, number, number];
type Candidate = { hex: string; hue: number; seen: Views };

const CVD: [[Triple, Triple, Triple], [Triple, Triple, Triple]] = [
  [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
];
const channel = (hex: string, i: number) => {
  const c = parseInt(hex.slice(i, i + 2), 16) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const toLinear = (hex: string): Triple => [channel(hex, 1), channel(hex, 3), channel(hex, 5)];
const toLab = ([r, g, b]: Triple): Lab => {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};
/** [normal, protan, deutan] views of a color. */
const views = (hex: string): Views => {
  const rgb = toLinear(hex);
  const simulate = (M: [Triple, Triple, Triple]): Lab => {
    const mix = (row: Triple) => Math.min(1, Math.max(0, row[0] * rgb[0] + row[1] * rgb[1] + row[2] * rgb[2]));
    return toLab([mix(M[0]), mix(M[1]), mix(M[2])]);
  };
  const [protan, deutan] = CVD;
  return [toLab(rgb), simulate(protan), simulate(deutan)];
};
const dist = (a: Lab, b: Lab) => 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** 1 or more means the pair is far enough apart: 8 under color blindness, 15 otherwise. */
const score = (a: Views, b: Views) => Math.min(dist(a[0], b[0]) / 15, dist(a[1], b[1]) / 8, dist(a[2], b[2]) / 8);

const gamutHex = (L: number, C: number, hue: number) => {
  const a = C * Math.cos((hue * Math.PI) / 180),
    b = C * Math.sin((hue * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  if (rgb.some((v) => v < -0.0005 || v > 1.0005)) return null;
  return (
    '#' +
    rgb
      .map((v) => {
        const c = Math.min(1, Math.max(0, v));
        return Math.round(255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055))
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
};
// lightness steps inside the band that can reach 3:1 against each mode's surfaces
const LEVELS: Record<Mode, number[]> = { light: [0.45, 0.5, 0.55, 0.6, 0.645], dark: [0.55, 0.59, 0.63, 0.66, 0.695] };
const cache: Partial<Record<Mode, Candidate[]>> = {};
const candidates = (mode: Mode) =>
  (cache[mode] ??= LEVELS[mode].flatMap((L) =>
    Array.from({ length: 36 }, (_, i) => {
      const hue = i * 10;
      const found: Candidate[] = [];
      for (let C = 0.17; C >= 0.11; C -= 0.01) {
        const hex = gamutHex(L, C, hue);
        if (hex) {
          found.push({ hex, hue, seen: views(hex) });
          break;
        }
      }
      // a muted version of each hue widens the choice when the vivid ones collide
      const muted = gamutHex(L, 0.11, hue);
      if (muted && muted !== found[0]?.hex) found.push({ hex: muted, hue, seen: views(muted) });
      return found;
    }).flat(),
  ));

/** Five colors, the first near the given color's hue, each next one as far as possible from all before it. */
export function chartColors(near: string, mode: Mode, readable: (hex: string) => boolean): string[] {
  const usable = candidates(mode).filter((c) => readable(c.hex));
  const [, a, b] = views(near)[0];
  const target = (Math.atan2(b, a) * 180) / Math.PI;
  const off = (c: Candidate) =>
    Math.abs(((c.hue - target + 540) % 360) - 180) + Math.abs(c.seen[0][0] - (mode === 'light' ? 0.55 : 0.63)) * 100;
  const starts = [...usable].sort((x, y) => off(x) - off(y));
  let result: Candidate[] = [],
    resultScore = -1;
  // start at the given hue; move away only if five separable colors cannot be built from there
  for (const start of starts.filter((_, i) => i % 7 === 0)) {
    const chosen = [start];
    let lowest = Infinity;
    while (chosen.length < 5) {
      let best = start,
        top = -1;
      for (const c of usable) {
        const s = Math.min(...chosen.map((x) => score(x.seen, c.seen)));
        if (s > top) [best, top] = [c, s];
      }
      chosen.push(best);
      lowest = Math.min(lowest, top);
    }
    if (lowest > resultScore) [result, resultScore] = [chosen, lowest];
    if (resultScore >= 1) break;
  }
  return result.map((c) => c.hex);
}

/** Neighboring series that are too close to tell apart, for warning about hand-edited colors. */
export const closeCharts = (c: Record<string, string>) =>
  [1, 2, 3, 4]
    .filter((i) => score(views(c[`chart-${i}`] ?? ''), views(c[`chart-${i + 1}`] ?? '')) < 1)
    .map((i) => [`chart-${i}`, `chart-${i + 1}`] as const);
