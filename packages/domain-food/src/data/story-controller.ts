// The choice of what a story image shows and its save, once for the web and the Expo app (SCR-114, F-137, Tasks 473, 909).
// One save at a time, each on the revision the last one answered; a newer choice made meanwhile is sent after it. After a
// save that was not confirmed the revision is read again first: it may have been committed. A choice made elsewhere is
// merged so that no field either choice leaves out comes back into the picture.
//
// React-free, as `createDashboardController`: each app's StoryScreen reads it through `useSyncExternalStore` and words
// what it says (`problem`, `changed`). In data/, not model/: it drives the settings adapter (EN-4).
import { pendingKey, runWithPending } from '@reps/backend';
import type { AccountId } from '@reps/shared/ids';
import { storyExclusions, type StoryField } from '../model/story.ts';
import type { FoodStorySettings, StorySettings } from './story-settings.ts';

type Fields = ReadonlyArray<string>;

/** One immutable value per change, so `useSyncExternalStore` sees the same object until something changes. */
export type StoryChoice = {
  /** The fields left out of the picture. */
  excluded: Fields;
  /** The saved revision the choice is based on; `null` while none is saved. */
  revision: number | null;
  /** The choice is not known to be saved. */
  unsaved: boolean;
  saving: boolean;
  /** Why the choice is not saved; the app words it. */
  problem: { kind: string } | null;
  /** A choice made elsewhere was merged into this one. */
  changed: boolean;
};

export type StoryController = {
  subscribe(listener: () => void): () => void;
  getSnapshot(): StoryChoice;
  /** Takes over a newer saved choice that was read again; nothing while a save runs. */
  refresh(saved: StorySettings | null): void;
  /** Shows or leaves out one field and saves the choice; offline it is only kept on the screen. */
  toggle(field: StoryField, shown: boolean, online: boolean): void;
};

/** Every field either choice leaves out: merging never puts an excluded field back into the picture. */
const union = (a: Fields, b: Fields): Fields => [...new Set([...a, ...b])];
const sameFields = (a: Fields, b: Fields | null): boolean =>
  b !== null && a.length === b.length && a.every((field) => b.includes(field));

export function createStoryController(
  { accountId, storySettings }: { accountId: AccountId; storySettings: FoodStorySettings },
  initial: StorySettings | null,
): StoryController {
  let snapshot: StoryChoice = {
    excluded: storyExclusions(initial),
    revision: initial?.revision ?? null,
    unsaved: false,
    saving: false,
    problem: null,
    changed: false,
  };
  const listeners = new Set<() => void>();
  /** The newest choice still to send. */
  let wanted: Fields | null = null;
  /** The choice of the last save that got no confirmation, to tell its own commit from a change made elsewhere. */
  let attempted: Fields | null = null;

  const set = (patch: Partial<StoryChoice>): void => {
    snapshot = { ...snapshot, ...patch };
    for (const listener of listeners) listener();
  };

  /** Takes the newest choice to send, leaving none. */
  const take = (): Fields | null => {
    const next = wanted;
    wanted = null;
    return next;
  };

  const save = async (next: Fields): Promise<void> => {
    wanted = next;
    if (snapshot.saving) return;
    let { revision, unsaved: reread } = snapshot;
    set({ saving: true });
    const failed = (problem: { kind: string }): void => {
      reread = true;
      set({ unsaved: true, problem });
    };
    for (let sent = take(); sent; sent = take()) {
      if (reread) {
        const fresh = await storySettings.getStorySettings({ accountId });
        if (!fresh.ok) {
          failed(fresh.error);
          continue;
        }
        const other = fresh.value;
        if (other && other.revision > (revision ?? 0) && !sameFields(other.excludedFields, attempted)) {
          sent = union(sent, other.excludedFields);
          if (wanted) wanted = union(wanted, other.excludedFields);
          set({ excluded: union(snapshot.excluded, other.excludedFields), changed: true });
        }
        revision = other?.revision ?? null;
        reread = false;
      }
      const input = { excludedFields: sent, baseRevision: revision };
      const done = await runWithPending(
        pendingKey(accountId, 'discovery_save_story_settings', accountId, 'save'),
        input,
        (operationId) => storySettings.saveStorySettings(input, { operationId, accountId }),
      );
      if (done.ok) {
        revision = done.value.revision;
        attempted = null;
        set({ revision, unsaved: false, problem: null });
      } else if (done.error.kind === 'stale_revision') {
        const { current, currentRevision } = done.error;
        const merged = union(union(current.excludedFields, sent), wanted ?? []);
        wanted = sameFields(merged, current.excludedFields) ? null : merged;
        revision = currentRevision;
        set({ excluded: merged, revision, unsaved: wanted !== null, problem: null, changed: true });
      } else {
        attempted = sent;
        failed(done.error);
      }
    }
    set({ saving: false });
  };

  return {
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSnapshot: () => snapshot,
    refresh(saved) {
      if (snapshot.saving || !saved || saved.revision <= (snapshot.revision ?? 0)) return;
      // A choice not known to be saved keeps its exclusions.
      set({
        excluded: snapshot.unsaved ? union(snapshot.excluded, saved.excludedFields) : saved.excludedFields,
        revision: saved.revision,
      });
    },
    toggle(field, shown, online) {
      const { excluded, unsaved, saving } = snapshot;
      const next = shown ? excluded.filter((f) => f !== field) : [...excluded, field];
      set({ excluded: next, unsaved: unsaved || !online, changed: false });
      if (!online && !saving) set({ problem: { kind: 'offline' } });
      else void save(next);
    },
  };
}
