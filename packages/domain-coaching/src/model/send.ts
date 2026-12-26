// What a failed note or comment send means for the next press (BR-019, AC-F022-05, RV3-016), shared by the web and the
// native composers. `unconfirmed`: keep the operation id. `held`: keep the id and say why, because the earlier send may
// have been stored or (`unauthenticated`) stays recorded for a resend. `refused`: a definitive answer, a new id.
export function failedSend(kind: string, wasUnconfirmed: boolean): 'unconfirmed' | 'held' | 'refused' {
  if (kind === 'unconfirmed') return 'unconfirmed';
  if (kind === 'unauthenticated' || (wasUnconfirmed && (kind === 'offline' || kind === 'storage_unavailable'))) {
    return 'held';
  }
  return 'refused';
}
