// Audit fc4 B1: a failed session read and a failed catalog search offer a retry that reads again, and the warning that
// the exercise's equipment was not saved stays after the catalog is gone.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { searchExerciseCatalog, type CatalogExercise, type EquipmentTagServer } from '@reps/domain-strength';
import { err, ok } from '@reps/shared/result';
import { t } from '@reps/i18n';
import { tExerciseCatalog } from '@reps/i18n/w2strength';
import { catalogParts, type CatalogProps } from '../../../apps/web/src/domains/strength/ui/catalog.tsx';
import { ToastProvider, ToastRegion } from '../../../apps/web/src/ui-kit/index.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT } from '../setup.tsx';
import { renderStrength, resetStrength } from './strength-render.tsx';
import '../modules/strength.ts';

vi.mock('@reps/domain-strength', async (original) => ({
  ...(await original<typeof import('@reps/domain-strength')>()),
  searchExerciseCatalog: vi.fn(),
}));

const ENTRY = { id: 'e1', name: 'Genuflexiuni cu bară', equipment: ['barbell'] } as unknown as CatalogExercise;

afterEach(async () => {
  vi.mocked(searchExerciseCatalog).mockReset();
  await resetStrength();
});

describe('a failed session read', () => {
  test('shows the error with a retry, and the retry shows the session', async () => {
    const strength = fakeStrength();
    const exercise = strength.seedExercise('Presă');
    const session = strength.seedSession({ date: '2026-12-07', sets: [{ exercise, load: '30', unit: 'kg', reps: 8 }] });
    const read = strength.getSession;
    let failing = true;
    strength.getSession = async (id) => (failing ? err({ kind: 'unconfirmed' }) : read(id));
    renderStrength({ route: `/antrenamente/sesiune/${session.id}`, strength });

    await screen.findByRole('heading', { name: t('error.generic') });
    failing = false;
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(/Presă/)).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t('error.generic') })).toBeNull();
  });
});

const picker = (Catalog: React.ComponentType<CatalogProps>, onCreated = vi.fn(), open = true) => (
  <ToastProvider routeKey="picker">
    {open ? (
      <Catalog
        ctx={{ online: true, accountId: CLIENT.id, data: fakeStrength() } as never}
        query="genu"
        exercises={[]}
        onCreated={onCreated}
      />
    ) : null}
    <ToastRegion />
  </ToastProvider>
);

describe('the exercise catalog', () => {
  test('a failed search shows a retry that searches the same text again', async () => {
    vi.mocked(searchExerciseCatalog)
      .mockResolvedValueOnce(err({ kind: 'unconfirmed' }))
      .mockResolvedValue(ok([ENTRY]));
    render(picker(catalogParts()));
    await userEvent.click(await screen.findByRole('button', { name: t('action.retry') }));
    expect(await screen.findByRole('button', { name: new RegExp(`^${ENTRY.name}`) })).toBeTruthy();
    expect(screen.queryByRole('button', { name: t('action.retry') })).toBeNull();
    expect(vi.mocked(searchExerciseCatalog).mock.calls.map(([text]) => text)).toEqual(['genu', 'genu']);
  });

  test('the warning that the equipment was not saved stays after the catalog closes', async () => {
    vi.mocked(searchExerciseCatalog).mockResolvedValue(ok([ENTRY]));
    const tags = { setExerciseEquipment: async () => err({ kind: 'unconfirmed' }) } as unknown as EquipmentTagServer;
    const Catalog = catalogParts(tags);
    const onCreated = vi.fn();
    const view = render(picker(Catalog, onCreated));
    await userEvent.click(await screen.findByRole('button', { name: new RegExp(`^${ENTRY.name}`) }));
    await waitFor(() => expect(onCreated).toHaveBeenCalledTimes(1));
    view.rerender(picker(Catalog, onCreated, false));
    expect(screen.queryByRole('button', { name: new RegExp(`^${ENTRY.name}`) })).toBeNull();
    expect(screen.getByText(tExerciseCatalog('picker.catalog.equipmentFailed'))).toBeTruthy();
  });
});
