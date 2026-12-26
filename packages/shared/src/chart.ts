/** The top of a chart's value axis: the next 1, 2, 5 or 10 step at or above `max`; 1 when there is nothing above 0. */
export function niceMax(max: number): number {
  if (!(max > 0)) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 5, 10].map((m) => m * magnitude).find((s) => s >= max) ?? max;
}
