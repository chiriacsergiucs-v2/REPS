// Task 932 (F-007): on the phone, picking a shared catalog exercise creates the own exercise and saves its equipment; a
// name the person already has is not listed.
import { equipmentWords, tExerciseCatalog } from '@reps/i18n/w2strength';
import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { fakeIdentity, ok, renderInSession, session } from './harness.tsx';

const mockEntry = { id: 'e1', name: 'Genuflexiuni cu bară', equipment: ['barbell'] };
const mockSearch = jest.fn(async () => ({ ok: true, value: [mockEntry] }));
const mockCreate = jest.fn(async (name: string) => ({
  ok: true,
  value: { exercise: { id: 'x1', name, revision: 1 } },
}));
const mockTag = jest.fn(async (input: { exerciseId: string; tags: string[] }) => ({
  ok: true,
  value: { id: input.exerciseId, name: mockEntry.name, revision: 2, equipmentNeeded: input.tags },
}));
jest.mock('@reps/domain-strength', () => ({
  ...jest.requireActual('@reps/domain-strength'),
  searchExerciseCatalog: (...args: []) => mockSearch(...args),
  strengthData: { createExercise: (name: string) => mockCreate(name) },
  backendEquipmentTags: { setExerciseEquipment: (input: { exerciseId: string; tags: string[] }) => mockTag(input) },
}));

import { ExerciseCatalog } from '../../src/features/strength/ExerciseCatalog.tsx';

const open = (exercises: { id: string; name: string; revision: number }[], onCreated = jest.fn()) =>
  renderInSession(
    <ExerciseCatalog accountId="a1" query="genu" online exercises={exercises as never} onCreated={onCreated} />,
    fakeIdentity({ restoreSession: async () => ok(session) }),
  );

beforeEach(() => jest.clearAllMocks());

describe('shared exercise catalog on the phone', () => {
  it('a pick creates the exercise, saves its equipment and hands it on', async () => {
    const onCreated = jest.fn();
    await open([], onCreated);
    await fireEvent.press(await screen.findByText(mockEntry.name));
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(mockTag.mock.calls[0]?.[0].tags).toEqual(equipmentWords(mockEntry.equipment));
  });

  it('a name the person already has is not listed', async () => {
    await open([{ id: 'x1', name: mockEntry.name, revision: 1 }]);
    await waitFor(() => expect(mockSearch).toHaveBeenCalled());
    expect(screen.queryByText(tExerciseCatalog('picker.catalog.title'))).toBeNull();
  });
});
