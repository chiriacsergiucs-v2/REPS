// Whether a command's operation id stays held after its answer, by the rule of `runWithPending`: the screen locks the
// fields it sent and offers Retry while it does. `offline` sent nothing, so what was held stays held.
export function stillHeld(result: { ok: boolean; error?: { kind: string } }, before: boolean): boolean {
  if (result.ok) return false;
  const kind = result.error?.kind;
  if (kind === 'offline') return before;
  return kind === 'unconfirmed' || kind === 'unauthenticated';
}
