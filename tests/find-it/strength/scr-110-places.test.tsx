// SCR-110 Training places (RT-78, Task 294, F-052) and the place choice of the exercise picker (SCR-024) at 390 and
// 1280 px, with an in-memory server in place of the backend one: a place is added, chosen and cleared, its tags are added
// and removed, each refusal has its message, and the chosen place filters the picker.
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { pluralText, t } from '@reps/i18n';
import { tPlaces } from '@reps/i18n/places';
import { err, ok } from '@reps/shared/result';
import type { Uuid } from '@reps/shared/ids';
import type { IanaZone, Instant } from '@reps/shared/time';
import { newDraft, type StrengthLocation } from '@reps/domain-strength/model';
import { CLIENT, expectHeadingOutline, WIDTHS } from '../setup.tsx';
import { fakeStrength } from '../fakes/strength.ts';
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

let places: StrengthLocation[];
const place = (n: number, name: string, equipmentTags: string[]): StrengthLocation => ({
  id: `bb000000-0000-4000-8000-00000000000${n}` as Uuid,
  name,
  revision: 1,
  equipmentTags,
});

beforeEach(() => {
  window.localStorage.clear();
  places = [place(1, 'Sala mare', ['bară', 'rack']), place(2, 'Acasă', ['gantere'])];
  server.locations.mockReset().mockImplementation(async () => ok([...places]));
  server.createLocation.mockReset().mockImplementation(async (name: string) => {
    const same = places.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (same) return ok({ location: same, created: false });
    const made = place(places.length + 1, name, []);
    places.push(made);
    return ok({ location: { id: made.id, name, revision: 1 }, created: true });
  });
  server.setLocationEquipment.mockReset().mockImplementation(async ({ locationId, baseRevision, tags }) => {
    places = places.map((p) =>
      p.id === locationId
        ? { ...p, revision: baseRevision + 1, equipmentTags: tags.map((x: string) => x.toLowerCase()) }
        : p,
    );
    return ok(places.find((p) => p.id === locationId));
  });
});
afterEach(async () => {
  await resetStrength();
  window.localStorage.clear();
});

const open = (width: 390 | 1280) => renderStrength({ route: '/antrenamente/locuri', width, strength: fakeStrength() });
const row = (name: string) => screen.findByRole('button', { name: new RegExp(`^${name} `) });
const equipment = (name: string) =>
  screen.findByRole('region', { name: tPlaces('strength.location.equipment', { name }) });
const removeName = (tag: string) => tPlaces('strength.location.removeTag', { tag });
type User = ReturnType<typeof open>['user'];
/** The inline form of a field: its label finds it, its button sends it. */
async function typeInForm(user: User, button: string, label: string, text: string) {
  const field = await screen.findByRole('textbox', { name: label });
  const form = field.closest('form') as HTMLFormElement;
  if (text) await user.type(field, text);
  await user.click(within(form).getByRole('button', { name: button }));
  return form;
}

describe.each(WIDTHS)('SCR-110 at %i px', (width) => {
  test('T-194 the workouts screen links to it; a place is chosen, kept on this device, and cleared', async () => {
    const { user } = renderStrength({ route: '/antrenamente', width, strength: fakeStrength() });
    await user.click(await screen.findByRole('link', { name: tPlaces('strength.location.title') }));
    expect(await screen.findByRole('heading', { level: 1, name: tPlaces('strength.location.title') })).toBeTruthy();
    expect(document.title).toContain(tPlaces('strength.location.title'));
    const gym = await row('Sala mare');
    expect(gym.textContent).toContain('2 etichete de echipament');
    expect(gym.getAttribute('aria-pressed')).toBe('false');
    await user.click(gym);
    expect(gym.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText(tPlaces('strength.location.chosen'))).toBeTruthy();
    await equipment('Sala mare');
    expectHeadingOutline();
    // Leaving and coming back mounts the screen again: the choice is read from the device.
    window.history.back();
    await user.click(await screen.findByRole('link', { name: tPlaces('strength.location.title') }));
    expect((await row('Sala mare')).getAttribute('aria-pressed')).toBe('true');
    await user.click(await row('Sala mare'));
    expect(screen.queryByText(tPlaces('strength.location.chosen'))).toBeNull();
  });

  test('the first place is added by name and chosen; an empty name is refused before sending', async () => {
    places = [];
    const { user } = open(width);
    expect(await screen.findByText(tPlaces('strength.location.empty'))).toBeTruthy();
    const title = tPlaces('strength.location.add');
    const form = await typeInForm(user, title, tPlaces('strength.location.name'), '');
    expect(await within(form).findByText(tPlaces('strength.location.required'))).toBeTruthy();
    expect(server.createLocation).not.toHaveBeenCalled();
    // Enter in the field saves, as the button does (Task 990).
    await user.type(within(form).getByRole('textbox'), 'Parc{Enter}');
    expect(within(await equipment('Parc')).getByText(tPlaces('strength.location.noTags'))).toBeTruthy();
    expect((await row('Parc')).getAttribute('aria-pressed')).toBe('true');
  });

  test('a tag is added and removed on the revision of the place; focus stays in the list', async () => {
    const { user } = open(width);
    await user.click(await row('Sala mare'));
    await typeInForm(user, tPlaces('strength.location.addTag'), tPlaces('strength.location.tag'), 'Bancă');
    const region = await equipment('Sala mare');
    expect(await within(region).findByRole('button', { name: removeName('bancă') })).toBeTruthy();
    await user.click(within(region).getByRole('button', { name: removeName('bară') }));
    await waitFor(() => expect(within(region).queryByRole('button', { name: removeName('bară') })).toBeNull());
    expect(server.setLocationEquipment.mock.calls.map((c) => c[0])).toEqual([
      { locationId: places[0]?.id, baseRevision: 1, tags: ['bară', 'rack', 'Bancă'] },
      { locationId: places[0]?.id, baseRevision: 2, tags: ['rack', 'bancă'] },
    ]);
    await waitFor(() =>
      expect(document.activeElement).toBe(within(region).getByRole('button', { name: removeName('rack') })),
    );
  });

  test('a stale answer reloads the places and says so; a failed read can be retried', async () => {
    server.locations.mockImplementationOnce(async () => err({ kind: 'offline' }));
    const { user } = open(width);
    expect((await screen.findByRole('alert')).textContent).toBe(tPlaces('strength.location.loadFailed'));
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await user.click(await row('Acasă'));
    server.setLocationEquipment.mockImplementation(async () => {
      places = [place(2, 'Acasă', ['gantere', 'bandă'])];
      return err({ kind: 'stale_revision' });
    });
    await user.click(await screen.findByRole('button', { name: removeName('gantere') }));
    expect((await screen.findByRole('alert')).textContent).toBe(tPlaces('strength.location.stale'));
    expect(screen.getByRole('button', { name: removeName('bandă') })).toBeTruthy();
  });
});

describe.each(WIDTHS)('SCR-024 place choice at %i px', (width) => {
  const openPicker = async (chosen?: StrengthLocation) => {
    const strength = fakeStrength();
    Object.assign(strength.seedExercise('Genuflexiuni'), { equipmentNeeded: ['bară', 'rack'] });
    Object.assign(strength.seedExercise('Fluturări'), { equipmentNeeded: ['gantere'] });
    strength.seedExercise('Flotări');
    strength.draft = newDraft({
      accountId: CLIENT.id,
      sessionId: 'eeeeeeee-0000-4000-8000-000000000001' as Uuid,
      now: '2026-12-08T08:00:00.000Z' as Instant,
      zone: 'Europe/Bucharest' as IanaZone,
    });
    const { user } = renderStrength({ route: '/antrenamente/activ', width, strength });
    const add = await screen.findByRole('button', { name: t('active.addExercise') });
    // After the render, which starts from an empty device.
    if (chosen) window.localStorage.setItem(`reps.trainingPlace.${CLIENT.id}`, chosen.id);
    await user.click(add);
    return { user, dialog: await screen.findByRole('dialog', { name: t('picker.title') }) };
  };
  const listed = (dialog: HTMLElement) =>
    ['Genuflexiuni', 'Fluturări', 'Flotări'].filter((name) => within(dialog).queryByRole('button', { name }));

  test('choosing a place filters the picker, untagged exercises stay, and clearing it shows all', async () => {
    const { user, dialog } = await openPicker();
    const all = await within(dialog).findByRole<HTMLInputElement>('radio', { name: tPlaces('strength.location.all') });
    expect(all.checked).toBe(true);
    expect(listed(dialog)).toEqual(['Genuflexiuni', 'Fluturări', 'Flotări']);
    await user.click(within(dialog).getByRole('radio', { name: 'Acasă' }));
    expect(listed(dialog)).toEqual(['Fluturări', 'Flotări']);
    expect(within(dialog).getByText(pluralText(tPlaces('strength.location.hidden', { n: '1' }), 1))).toBeTruthy();
    await user.click(all);
    expect(listed(dialog)).toEqual(['Genuflexiuni', 'Fluturări', 'Flotări']);
  });

  test('the place chosen on SCR-110 is already applied when the picker opens', async () => {
    const { dialog } = await openPicker(places[0]);
    await waitFor(() => expect(listed(dialog)).toEqual(['Genuflexiuni', 'Flotări']));
  });

  test('without a place, or when the places cannot be read, every exercise stays', async () => {
    places = [];
    const { dialog } = await openPicker();
    expect(within(dialog).queryByRole('radiogroup')).toBeNull();
    expect(listed(dialog)).toHaveLength(3);
    cleanup();
    server.locations.mockImplementation(async () => err({ kind: 'offline' }));
    const failed = await openPicker();
    expect(await within(failed.dialog).findByText(tPlaces('strength.location.loadFailed'))).toBeTruthy();
    expect(listed(failed.dialog)).toHaveLength(3);
  });
});

describe('SCR-110 rename and delete', () => {
  test('a place is renamed, and deleted only after the confirmation', async () => {
    server.renameLocation.mockImplementation(async ({ locationId, name }) => {
      places = places.map((p) => (p.id === locationId ? { ...p, name, revision: p.revision + 1 } : p));
      return ok(places[0] as StrengthLocation);
    });
    server.deleteLocation.mockImplementation(async ({ locationId }) => {
      places = places.filter((p) => p.id !== locationId);
      return ok({ id: locationId });
    });
    const { user } = open(390);
    await user.click(
      await screen.findByRole('button', { name: tPlaces('strength.location.renameNamed', { name: 'Acasă' }) }),
    );
    const dialog = await screen.findByRole('dialog', { name: tPlaces('strength.location.rename') });
    const field = within(dialog).getByRole('textbox');
    await user.clear(field);
    await user.type(field, 'Garaj{Enter}');
    await user.click(
      await screen.findByRole('button', { name: tPlaces('strength.location.deleteNamed', { name: 'Garaj' }) }),
    );
    expect(server.deleteLocation).not.toHaveBeenCalled();
    const ask = await screen.findByRole('alertdialog', { name: tPlaces('strength.location.delete') });
    await user.click(within(ask).getByRole('button', { name: t('action.delete') }));
    await waitFor(() => expect(screen.queryByText('Garaj')).toBeNull());
  });
});
