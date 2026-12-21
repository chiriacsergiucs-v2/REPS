// The viewer's local planning edits (answers, task status and milestone, milestone names, picked tasks), kept in this
// browser's localStorage until they are exported (planningExport.ts). Nothing is sent anywhere.
import { createContext, useContext, useMemo, useState, type ReactElement, type ReactNode } from 'react';
import { readStored, writeStored } from './ctx.tsx';
import type { Planning, PlanningMilestone, PlanningTask, TaskStatus } from './data.ts';
import {
  EMPTY_EDITS,
  buildExport,
  changeCount,
  parseEdits,
  type Edits,
  type PlanningExport,
} from './planningExport.ts';

export const EDITS_KEY = 'reps-planning-edits';

export type EditsCtx = {
  edits: Edits;
  setAnswer: (question: number, answer: string) => void;
  setTask: (task: number, patch: { milestone?: string; status?: TaskStatus }) => void;
  setMilestone: (id: string, patch: { name?: string; description?: string }) => void;
  togglePick: (task: number) => void;
  /** Picks or unpicks several tasks at once. */
  setPicks: (tasks: number[], on: boolean) => void;
  clear: () => void;
  /** The export as it would be downloaded now (exportedAt is stamped again on download). */
  current: PlanningExport;
  count: number;
};

const EditsContext = createContext<EditsCtx | null>(null);

export function EditsProvider({ planning, children }: { planning: Planning; children: ReactNode }): ReactElement {
  const [edits, setEdits] = useState<Edits>(() => parseEdits(readStored(EDITS_KEY)));
  const value = useMemo<EditsCtx>(() => {
    const update = (next: Edits) => {
      setEdits(next);
      writeStored(EDITS_KEY, JSON.stringify(next));
    };
    const current = buildExport(edits, planning);
    return {
      edits,
      setAnswer: (question, answer) => update({ ...edits, answers: { ...edits.answers, [question]: answer } }),
      setTask: (task, patch) =>
        update({ ...edits, tasks: { ...edits.tasks, [task]: { ...edits.tasks[task], ...patch } } }),
      setMilestone: (id, patch) =>
        update({ ...edits, milestones: { ...edits.milestones, [id]: { ...edits.milestones[id], ...patch } } }),
      togglePick: (task) =>
        update({
          ...edits,
          pick: edits.pick.includes(task) ? edits.pick.filter((n) => n !== task) : [...edits.pick, task],
        }),
      setPicks: (tasks, on) => {
        const rest = edits.pick.filter((n) => !tasks.includes(n));
        update({ ...edits, pick: on ? [...rest, ...tasks] : rest });
      },
      clear: () => update(EMPTY_EDITS),
      current,
      count: changeCount(current),
    };
  }, [edits, planning]);
  return <EditsContext.Provider value={value}>{children}</EditsContext.Provider>;
}

export function useEdits(): EditsCtx {
  const v = useContext(EditsContext);
  if (!v) throw new Error('useEdits outside EditsProvider');
  return v;
}

/** A task's status and milestone with the local edit applied, and whether either differs from the store. */
export function useTaskState(t: PlanningTask): { status: TaskStatus; milestone: string; changed: boolean } {
  const { edits } = useEdits();
  const e = edits.tasks[t.number];
  const status = e?.status ?? t.status;
  const milestone = e?.milestone ?? t.milestone;
  return { status, milestone, changed: status !== t.status || milestone !== t.milestone };
}

/** A milestone's name and description with the local edit applied. */
export function useMilestoneText(m: PlanningMilestone): { name: string; description: string } {
  const { edits } = useEdits();
  const e = edits.milestones[m.id];
  return { name: e?.name ?? m.name, description: e?.description ?? m.description };
}
