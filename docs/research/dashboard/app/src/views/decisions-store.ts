// Decisions recorded in this browser only, keyed `order:<n>` for the decision queue and by entry id for the approval
// sheet. The in-memory copy is the source of truth; localStorage mirrors it best-effort (a private window can refuse
// it, and then the choices live for this page only). Other tabs sync through the storage event. They never reach the
// repository: the export file is what the team carries over.
import { useCallback, useEffect, useState } from 'react';
import { planningConfigured, usePlanning } from '../planning.tsx';
import { readStored, writeStored } from '../ctx.tsx';
import { decisionInbox } from '../planningRecords.ts';

export type Decision = { d?: 'approve' | 'defer' | 'reject' | 'discuss' | undefined; n?: string | undefined };
export type Decisions = Record<string, Decision>;
const KEY = 'ritm-plan-decisions';
const VERSION = 1;
const EVENT = 'ritm-plan-decisions';

function fromStorage(): Decisions {
  try {
    const parsed: unknown = JSON.parse(readStored(KEY) ?? 'null');
    if (parsed && typeof parsed === 'object' && 'v' in parsed && (parsed as { v: unknown }).v === VERSION) {
      const d = (parsed as { decisions?: unknown }).decisions;
      if (d && typeof d === 'object' && !Array.isArray(d)) return d as Decisions;
    }
  } catch {
    // unreadable or absent: start empty
  }
  return {};
}

let cache: Decisions = fromStorage();

function commit(next: Decisions): void {
  cache = next;
  writeStored(KEY, JSON.stringify({ v: VERSION, decisions: next }));
  window.dispatchEvent(new Event(EVENT));
}

export function useDecisions(): [Decisions, (key: string, patch: Decision) => void, () => void] {
  const planning = usePlanning();
  const [state, setState] = useState<Decisions>(cache);
  useEffect(() => {
    const local = () => setState(cache);
    const other = (e: StorageEvent) => {
      if (e.key === KEY) {
        cache = fromStorage();
        setState(cache);
      }
    };
    window.addEventListener(EVENT, local);
    window.addEventListener('storage', other);
    return () => {
      window.removeEventListener(EVENT, local);
      window.removeEventListener('storage', other);
    };
  }, []);
  const set = useCallback((key: string, patch: Decision) => {
    const merged: Decision = { ...(cache[key] ?? {}), ...patch };
    const rest = Object.fromEntries(Object.entries(cache).filter(([k]) => k !== key));
    commit(merged.d || merged.n ? { ...rest, [key]: merged } : rest);
  }, []);
  const clear = useCallback(() => commit({}), []);
  if (planningConfigured) {
    const confirmed: Decisions = {};
    if (planning) {
      for (const { order, confirmed: row } of decisionInbox(planning.source, planning.state.snapshot)) {
        if (row) confirmed[`order:${order}`] = { d: row.outcome ?? undefined, n: row.rationale ?? undefined };
      }
    }
    return [confirmed, () => undefined, () => undefined];
  }
  return [state, set, clear];
}
