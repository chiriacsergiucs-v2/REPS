/** The top of a chart's value axis: the next 1, 2, 5 or 10 step at or above `max`; 1 when there is nothing above 0. */
export function niceMax(max: number): number {
  if (!(max > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= max) ?? max;
}

/**
 * Round value-axis ticks around the data: about four steps of 1, 2, 2.5 or 5 times a power of ten, never finer than
 * `finest`. The axis starts at 0, or near the lowest value when the whole series sits in the upper half.
 */
export function axisTicks(min: number, max: number, finest = 1): number[] {
  const low = min > max / 2 && max > min ? min : Math.min(0, min);
  const raw = Math.max((max - low) / 4, finest);
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const step =
    [1, 2, 2.5, 5, 10]
      .map((m) => m * magnitude)
      .find((s) => s >= raw && Number.isInteger(Math.round((s / finest) * 1e6) / 1e6)) ?? 10 * magnitude;
  const from = Math.floor(low / step);
  const to = Math.max(from + 1, Math.ceil(max / step));
  return Array.from({ length: to - from + 1 }, (_, i) => Number(((from + i) * step).toPrecision(12)));
}
