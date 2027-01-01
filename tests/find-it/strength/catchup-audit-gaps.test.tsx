// Audit catch-up: the rest tone is allowed by any press after a reload, the workouts screen links to the schedule,
// and a removed equipment tag comes back on undo.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import { addSet, newDraft, type StrengthLocation } from '@reps/domain-strength/model';
import type { Decimal } from '@reps/shared/decimal';
import type { Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { IanaZone, Instant } from '@reps/shared/time';
import { href } from '../../../apps/web/src/app/router.tsx';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import '../modules/strength.ts';

const server = vi.hoisted(() => ({
  locations: vi.fn(),
  createLocation: vi.fn(),
  setLocationEquipment: vi.fn(),
  renameLocation: vi.fn(),
  deleteLocation: vi.fn(),
  setExerciseEquipment: vi.fn(),
}));
vi.mock('@reps/domain-strength', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  backendEquipmentTags: server,
}));

const START = Date.parse('2026-12-08T10:00:00.000Z');
const tones = vi.fn();

class FakeAudio {
  state = 'suspended';
  currentTime = 0;
  destination = {};
  resume = async () => void (this.state = 'running');
  createGain = () => ({ gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() }, connect: vi.fn() });
  createOscillator = () => ({ frequency: { value: 0 }, connect: vi.fn(), start: tones, stop: vi.fn() });
}

afterEach(async () => {
  await resetStrength();
  window.localStorage.clear();
  vi.unstubAllGlobals();
});

/** A reopened workout with a 90 s rest that started 60 s ago. */
function resting() {
  const strength = fakeStrength();
  const row = strength.seedExercise('Ramat cu bara');
  const empty = newDraft({
    accountId: CLIENT.id,
    sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
    now: '2026-12-08T08:00:00.000Z' as Instant,
    zone: 'Europe/Bucharest' as IanaZone,
  });
  strength.draft = {
    ...addSet(empty, {
      id: 'eeeeeeee-0000-4000-8000-000000000100' as Uuid,
      exerciseId: row.id,
      exerciseName: row.name,
      loadValue: '30' as Decimal,
      loadUnit: 'kg',
      reps: 8,
      savedAt: '2026-12-08T09:59:00.000Z' as Instant,
    }),
    restTimerRun: { exerciseId: row.id, startedAt: '2026-12-08T09:59:00.000Z' as Instant, durationSeconds: 90 },
  };
  strength.timerList = [{ exerciseId: row.id, enabled: true, durationSeconds: 90, revision: 1 }];
  return strength;
}

async function restEndAfter(press: boolean): Promise<void> {
  tones.mockClear();
  vi.stubGlobal('AudioContext', FakeAudio);
  let now = START;
  renderStrength({ route: '/antrenamente/activ', strength: resting(), clock: () => new Date(now).toISOString() });
  await screen.findByRole('timer');
  // The press listeners come with a passive effect, which may not have run yet when the timer is first seen.
  await act(async () => {});
  if (press) fireEvent.keyDown(document.body, { key: 'Shift' });
  now = START + 30_000;
  await act(async () => void (await new Promise((resolve) => setTimeout(resolve, 1100))));
  await waitFor(() => expect(screen.getByRole('timer').textContent).toContain(t('timer.done')));
}

// The audio context lives in the module for the whole file, so the case without a press runs first.
describe('rest tone after a reload', () => {
  test('without any press no tone can play', async () => {
    await restEndAfter(false);
    expect(tones).not.toHaveBeenCalled();
  });

  test('a press anywhere allows the tone, with no set saved', async () => {
    await restEndAfter(true);
    expect(tones).toHaveBeenCalledTimes(1);
  });
});

describe('workouts and places', () => {
  test('the workouts screen links to the training schedule', async () => {
    renderStrength({ route: '/antrenamente', strength: fakeStrength() });
    const link = await screen.findByRole('link', { name: new RegExp(`^${t('schedule.title')}`) });
    expect(link.getAttribute('href')).toBe(href('/antrenamente/program'));
  });

  test('a removed tag comes back in its place on undo', async () => {
    let place: StrengthLocation = {
      id: 'bb000000-0000-4000-8000-000000000001' as Uuid,
      name: 'Sala mare',
      revision: 1,
      equipmentTags: ['bară', 'rack'],
    };
    server.locations.mockImplementation(async () => ok([place]));
    server.setLocationEquipment.mockImplementation(async ({ baseRevision, tags }) => {
      place = { ...place, revision: baseRevision + 1, equipmentTags: tags };
      return ok(place);
    });
    const { user } = renderStrength({ route: '/antrenamente/locuri', strength: fakeStrength() });
    await user.click(await screen.findByRole('button', { name: /^Sala mare / }));
    const equipment = await screen.findByRole('region', {
      name: tPlaces('strength.location.equipment', { name: 'Sala mare' }),
    });
    const remove = (tag: string) => tPlaces('strength.location.removeTag', { tag });
    await user.click(within(equipment).getByRole('button', { name: remove('bară') }));
    await waitFor(() => expect(within(equipment).queryByRole('button', { name: remove('bară') })).toBeNull());
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    await waitFor(() => expect(place.equipmentTags).toEqual(['bară', 'rack']));
    expect(await within(equipment).findByRole('button', { name: remove('bară') })).toBeTruthy();
  });
});
