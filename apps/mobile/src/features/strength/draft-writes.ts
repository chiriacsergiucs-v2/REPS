// One queue for every read-then-write of the workout draft on this device, so no write is built on a copy that another
// write (or the finish) has already replaced. It is module-wide: a screen left and opened again shares it.
let last: Promise<unknown> = Promise.resolve();

export function queueDraftWrite<T>(step: () => Promise<T>): Promise<T> {
  const run = last.then(step);
  last = run.catch(() => undefined);
  return run;
}
