// Renders the bare app as a trainer (or a client) with the in-memory coaching fakes as `data.coaching`,
// `data.strengthTrainer` and `data.foodTrainer` (G-054). TV-016: client Ana, sessions of 7 and 8 Dec with "Ramat cu
// haltera" (30 kg × 8, then 30 kg × 10), food entries of 90 kcal and 375 kJ on 8 Dec.
import { cleanup } from '@testing-library/react';
import { coachingParts, type CoachingSwitches } from '../../../apps/web/src/app/trainer-shared.ts';
import type { Connection } from '../../../apps/web/src/domains/consent/index.ts';
import type { WorkoutSession } from '../../../apps/web/src/domains/strength/index.ts';
import type { Decimal } from '../../../apps/web/src/shared/decimal.ts';
import type { AccountId } from '../../../apps/web/src/shared/ids.ts';
import type { CivilDate, Instant } from '../../../apps/web/src/shared/time.ts';
import {
  fakeCoaching,
  fakeTrainerReads,
  foodEntry,
  session,
  set,
  type FakeCoaching,
  type FakeTrainerReads,
} from '../fakes/coaching.ts';
import { ALEX, connection, fakeConsent, type FakeConsent } from '../fakes/consent.ts';
import { expectAccessible, renderApp, type RenderAppOptions } from '../setup.tsx';

export const TRAINER = { id: ALEX.id, email: ALEX.email };
export const ANA = { id: '0a0a0a0a-0000-4000-8000-0000000000a0' as AccountId, email: 'ana@exemplu.ro' };
export const LABEL = 'Ana – luni/joi';

export type Trainer = {
  consent: FakeConsent;
  pair: Connection;
  reads: FakeTrainerReads;
  coaching: FakeCoaching;
};

type Grants = { workouts: 'shared' | 'not_shared'; nutrition: 'shared' | 'not_shared' };

/** The TV-016 pair as the trainer sees it; `grants` decides what the consent fake confirms. */
export function trainerWorld(grants: Grants = { workouts: 'shared', nutrition: 'shared' }): Trainer {
  const consent = fakeConsent({ me: TRAINER.id });
  const pair = connection(ANA.id, {
    myPosition: 'trainer',
    trainerId: TRAINER.id,
    clientLabel: LABEL,
    clientEmail: ANA.email,
    grants: { workouts: { state: grants.workouts, version: 1 }, nutrition: { state: grants.nutrition, version: 1 } },
  });
  consent.connections.push(pair);
  const shared = () => consent.connections[0]?.grants.workouts.state === 'shared';
  const nutrition = () => consent.connections[0]?.grants.nutrition.state === 'shared';
  const reads = fakeTrainerReads({
    readable: shared,
    nutritionReadable: nutrition,
    sessions: [
      session(ANA.id, { sessionDate: '2026-12-07' as CivilDate, sets: [set({ reps: 8 })] }),
      session(ANA.id, {
        sessionDate: '2026-12-08' as CivilDate,
        sets: [set({ reps: 10 }), set({ position: 2, loadValue: '32.5' as Decimal, reps: 8 })],
      }),
    ],
    entries: [
      foodEntry(ANA.id),
      foodEntry(ANA.id, {
        route: 'energy_only',
        foodName: 'Gustare',
        labelEnergyValue: '375' as Decimal,
        energyValue: '375' as Decimal,
        energyUnit: 'kJ',
        basis: 'whole_portion',
        preparationState: null,
        portionQuantity: null,
        portionMeasure: null,
        recordedAt: '2026-12-08T12:00:00.000Z' as Instant,
      }),
    ],
  });
  const coaching = fakeCoaching({ me: TRAINER.id, role: 'trainer', readable: shared });
  return { consent, pair, reads, coaching };
}

/** Revokes a category as a confirmed change on the server (C-CO-07). */
export function revoke(world: Trainer, category: 'workouts' | 'nutrition'): void {
  const c = world.consent.connections[0];
  if (c) c.grants[category] = { state: 'not_shared', version: c.grants[category].version + 1 };
}

type Options = RenderAppOptions & { switches?: Partial<CoachingSwitches> };

export function renderWith(world: { reads?: FakeTrainerReads; coaching: FakeCoaching }, options: Options) {
  Object.assign(coachingParts, { notes: true, comments: true, prep: true, ...options.switches });
  return renderApp({
    ...options,
    data: {
      ...options.data,
      coaching: world.coaching,
      ...(world.reads ? { strengthTrainer: world.reads.strength, foodTrainer: world.reads.food } : {}),
    },
  });
}

export function renderTrainer(world: Trainer, options: Options) {
  return renderWith(world, { account: TRAINER, ...options, data: { consent: world.consent, ...options.data } });
}

/** Unmounts, lets a closing dialog's history step land, then turns every coaching part back on. */
export async function resetCoaching(): Promise<void> {
  try {
    await expectAccessible(); // layer A before the unmount
  } finally {
    cleanup();
    await new Promise((resolve) => setTimeout(resolve, 30));
    Object.assign(coachingParts, { notes: true, comments: true, prep: true });
  }
}

export const clientRoute = (world: Trainer): string => `/conexiuni/client/${world.pair.relationshipId}`;

export function sessionOn(world: Trainer, date: string): WorkoutSession {
  const found = world.reads.sessions.find((s) => s.sessionDate === date);
  if (!found) throw new Error(`no session on ${date}`);
  return found;
}

/** The section a heading opens (the panels and blocks are labelled sections). */
export function sectionOf(heading: HTMLElement): HTMLElement {
  const section = heading.closest('section');
  if (!section) throw new Error('the heading is not inside a section');
  return section;
}

export function must<T>(value: T | undefined | null): T {
  if (value === undefined || value === null) throw new Error('expected a value');
  return value;
}
