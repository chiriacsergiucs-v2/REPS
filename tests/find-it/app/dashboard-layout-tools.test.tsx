// Task 913 (F-098, ADR-054): the layout tools of edit mode with the in-memory identity fake. Undo and redo step through
// the edit; a layout is saved under a name, used, duplicated and deleted; a file that is not a layout is refused.
import { screen, waitFor, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { err } from '@reps/shared/result';
import { closeDeviceStore } from '../../../apps/web/src/platform/device-store/index.ts';
import { t } from '@reps/i18n';
import { tWidgets } from '../../../packages/i18n/src/ro-widgets.ts';
import { fakeIdentity } from '../fakes/identity.ts';
import { fakeStrength } from '../fakes/strength.ts';
import { renderStrength, resetStrength } from '../strength/strength-render.tsx';
import '../modules/home.ts';
import '../modules/strength.ts';

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { configurable: true, value: new IDBFactory() });
});

afterEach(async () => {
  await resetStrength();
  await closeDeviceStore();
});

const action = (name: string, widget: string) => tWidgets('dashboard.action', { action: name, widget });
const widgetNames = () =>
  screen
    .getAllByRole('group')
    .map((g) => g.getAttribute('aria-label'))
    .filter(Boolean);

test('undo and redo, then save, use, duplicate and delete a named layout', async () => {
  const identity = fakeIdentity();
  const view = renderStrength({ route: '/jurnal', width: 390, strength: fakeStrength(), data: { identity } });
  const { user } = view;
  await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
  const food = t('journal.food.heading');
  const before = await waitFor(() => {
    expect(widgetNames()[0]).toBe(food);
    return widgetNames();
  });
  const undo = screen.getByRole('button', { name: tWidgets('dashboard.undo') });
  expect(undo.getAttribute('aria-disabled')).toBe('true');

  await user.click(await screen.findByRole('button', { name: action(tWidgets('dashboard.moveDown'), food) }));
  expect(widgetNames()[1]).toBe(food);
  await user.click(undo);
  expect(widgetNames()).toEqual(before);
  await user.click(screen.getByRole('button', { name: tWidgets('dashboard.redo') }));
  expect(widgetNames()[1]).toBe(food);

  await user.click(screen.getByRole('button', { name: tWidgets('dashboard.layouts') }));
  const sheet = await screen.findByRole('dialog', { name: tWidgets('dashboard.layouts') });
  await within(sheet).findByText(tWidgets('dashboard.layouts.empty'));
  await user.type(within(sheet).getByLabelText(tWidgets('dashboard.layouts.name')), 'Sală');
  await user.click(within(sheet).getByRole('button', { name: tWidgets('dashboard.layouts.save') }));
  await within(sheet).findByRole('listitem', { name: 'Sală' });

  await user.click(
    within(sheet).getByRole('button', { name: action(tWidgets('dashboard.layouts.duplicate'), 'Sală') }),
  );
  await within(sheet).findByRole('listitem', { name: 'Sală (copie)' });
  await user.click(
    within(sheet).getByRole('button', { name: action(tWidgets('dashboard.layouts.delete'), 'Sală (copie)') }),
  );
  await user.click(
    within(sheet).getByRole('button', { name: action(tWidgets('dashboard.layouts.confirmDelete'), 'Sală (copie)') }),
  );
  await waitFor(() => expect(within(sheet).queryByRole('listitem', { name: 'Sală (copie)' })).toBeNull());
  expect(identity.named.map((n) => n.name)).toEqual(['Sală']);

  await user.upload(
    within(sheet).getByLabelText(tWidgets('dashboard.file.import'), { selector: 'input' }),
    new File(['nope'], 'x.json', { type: 'application/json' }),
  );
  expect((await within(sheet).findByRole('alert')).textContent).toBe(tWidgets('dashboard.file.notALayout'));

  await user.click(within(sheet).getByRole('button', { name: action(tWidgets('dashboard.layouts.use'), 'Sală') }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(widgetNames()[1]).toBe(food);
});

test('a rename refused because the layout changed elsewhere works on the second try', async () => {
  const identity = fakeIdentity();
  const view = renderStrength({ route: '/jurnal', width: 390, strength: fakeStrength(), data: { identity } });
  const { user } = view;
  await user.click(await screen.findByRole('button', { name: t('dashboard.edit') }));
  await user.click(screen.getByRole('button', { name: tWidgets('dashboard.layouts') }));
  const sheet = await screen.findByRole('dialog', { name: tWidgets('dashboard.layouts') });
  const field = within(sheet).getByLabelText(tWidgets('dashboard.layouts.name'));
  await user.type(field, 'Sală');
  await user.click(within(sheet).getByRole('button', { name: tWidgets('dashboard.layouts.save') }));
  await within(sheet).findByRole('listitem', { name: 'Sală' });
  await user.click(within(sheet).getByRole('button', { name: action(tWidgets('dashboard.layouts.rename'), 'Sală') }));
  await user.clear(field);
  await user.type(field, 'Parc');
  const [saved] = identity.named;
  if (!saved) throw new Error('nothing saved');
  const changed = { ...saved, revision: saved.revision + 1 };
  identity.named = [changed];
  const save = vi
    .spyOn(identity, 'saveNamedLayout')
    .mockResolvedValueOnce(err({ kind: 'stale_revision', current: changed } as never));
  const rename = () => within(sheet).getByRole('button', { name: tWidgets('dashboard.layouts.saveName') });
  await user.click(rename());
  await within(sheet).findByRole('alert');
  await user.click(rename());
  await within(sheet).findByRole('listitem', { name: 'Parc' });
  expect(save.mock.calls.map((c) => c[0].baseRevision)).toEqual([saved.revision, saved.revision + 1]);
});
