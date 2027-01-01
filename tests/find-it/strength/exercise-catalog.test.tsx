// Task 932 (F-007): picking a shared catalog exercise creates the own exercise and saves its equipment; a name the person
// already has is not listed.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { searchExerciseCatalog, type CatalogExercise, type EquipmentTagServer } from '@reps/domain-strength';
import { ok } from '@reps/shared/result';
import { equipmentWords, muscleWords } from '@reps/i18n/w2strength';
import { catalogParts } from '../../../apps/web/src/domains/strength/ui/catalog.tsx';
import { ToastProvider } from '../../../apps/web/src/ui-kit/index.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT } from '../setup.tsx';
import '../modules/strength.ts';

vi.mock('@reps/domain-strength', async (original) => ({
  ...(await original<typeof import('@reps/domain-strength')>()),
  searchExerciseCatalog: vi.fn(),
}));
afterEach(() => vi.restoreAllMocks());

const ENTRY = {
  id: 'e1',
  name: 'Genuflexiuni cu bară',
  equipment: ['barbell'],
  muscles: ['chest'],
} as unknown as CatalogExercise;

describe('shared exercise catalog in the picker', () => {
  test('a pick creates the exercise, saves its equipment and hands it on', async () => {
    vi.mocked(searchExerciseCatalog).mockResolvedValue(ok([ENTRY]));
    const data = fakeStrength();
    const tags = vi.fn(async (input: { exerciseId: string; tags: string[] }) =>
      ok({ id: input.exerciseId, name: ENTRY.name, revision: 2, equipmentNeeded: input.tags }),
    );
    const Catalog = catalogParts({ setExerciseEquipment: tags } as unknown as EquipmentTagServer);
    const onCreated = vi.fn();
    render(
      <ToastProvider routeKey="picker">
        <Catalog
          ctx={{ online: true, accountId: CLIENT.id, data } as never}
          query="genu"
          exercises={[]}
          onCreated={onCreated}
        />
      </ToastProvider>,
    );
    // Task 980: the row names the muscles in Romanian.
    await userEvent.click(
      await screen.findByRole('button', { name: new RegExp(`^${ENTRY.name}.*${muscleWords(['chest'])[0]}`) }),
    );
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    expect(tags.mock.calls[0]?.[0].tags).toEqual(equipmentWords(ENTRY.equipment));
  });

  test('a name the person already has is not listed', async () => {
    vi.mocked(searchExerciseCatalog).mockResolvedValue(ok([ENTRY]));
    const data = fakeStrength();
    const own = data.seedExercise(ENTRY.name);
    const Catalog = catalogParts();
    render(
      <ToastProvider routeKey="picker">
        <Catalog
          ctx={{ online: true, accountId: CLIENT.id, data } as never}
          query="genu"
          exercises={[own]}
          onCreated={() => {}}
        />
      </ToastProvider>,
    );
    await waitFor(() => expect(searchExerciseCatalog).toHaveBeenCalled());
    expect(screen.queryByRole('button')).toBeNull();
  });
});
