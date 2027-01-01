// SCR-014 "Repetă în alte zile" dialog (Task 80, BR-049, D-513; T-121, T-125, T-229, T-194, T-195, T-315) at 390 and
// 1280 px with the in-memory food fake: the chosen dates and the count before Confirm, the refused source day, repeated
// date and eighth date, one command for a double tap, kept dates and the same operation id on a retry, Cancel storing
// nothing, and an energy-only source repeated as is.
import { screen, waitFor, within } from '@testing-library/react';
import type { UserEvent } from '@testing-library/user-event';
import { afterEach, describe, expect, test } from 'vitest';
import { t } from '@reps/i18n';
import { fakeFood, type FakeFood } from '../fakes/food.ts';
import { CLIENT, renderApp, WIDTHS } from '../setup.tsx';
import { resetStrength } from '../strength/strength-render.tsx';
import '../modules/food.ts';

// A closing dialog's history step lands before the next test starts (as in the strength tests).
afterEach(resetStrength);

const SOURCE_DAY = '2026-12-07';
const repeats = (food: FakeFood) => food.calls.filter((c) => c.name === 'repeatFoodEntry');

async function openDialog(user: UserEvent) {
  await user.click(await screen.findByRole('button', { name: t('food.repeat.action') }));
  return screen.findByRole('dialog', { name: t('food.repeat.title') });
}

async function addDate(user: UserEvent, dialog: HTMLElement, iso: string) {
  const field = within(dialog).getByLabelText(t('food.repeat.date'));
  await user.clear(field);
  await user.type(field, iso);
  await user.click(within(dialog).getByRole('button', { name: t('food.repeat.add') }));
}

function open(food: FakeFood, id: string, width: (typeof WIDTHS)[number]) {
  return renderApp({ route: `/mancare/intrare/${id}`, width, account: CLIENT, data: { food } });
}

describe.each(WIDTHS)('RepeatEntryDialog at %i px', (width) => {
  test('T-194 the dialog lists the chosen dates in date order and the count before Confirm; Confirm creates one entry per date', async () => {
    const food = fakeFood();
    const source = food.seed({ journalDate: SOURCE_DAY, energyValue: '90', foodName: 'Iaurt' });
    const { user } = open(food, source.id, width);
    const dialog = await openDialog(user);
    expect(within(dialog).getAllByText(t('food.repeat.none')).length).toBeGreaterThan(0);
    expect(within(dialog).queryAllByRole('listitem')).toHaveLength(0);
    expect(
      within(dialog)
        .getByRole('button', { name: t('food.repeat.confirm') })
        .getAttribute('aria-disabled'),
    ).toBe('true');
    await addDate(user, dialog, '2026-12-10');
    await addDate(user, dialog, '2026-12-09');
    expect(within(dialog).getByText(t('food.repeat.countMany', { n: '2' }))).toBeTruthy();
    const items = within(dialog).getAllByRole('listitem');
    expect(items.map((li) => li.textContent)).toEqual([
      expect.stringContaining('9 dec.'),
      expect.stringContaining('10 dec.'),
    ]);
    // Nothing is stored before Confirm (BR-049).
    expect(repeats(food)).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: t('food.repeat.confirm') }));
    expect(await screen.findByText(t('food.repeat.savedMany', { n: '2' }))).toBeTruthy();
    expect(repeats(food)).toHaveLength(1);
    const copies = [...food.entries.values()].filter((e) => e.copiedFrom === source.id);
    expect(copies.map((e) => e.journalDate).sort()).toEqual(['2026-12-09', '2026-12-10']);
    expect(food.entries.get(source.id)?.journalDate).toBe(SOURCE_DAY);
  });

  test('one chosen date says "Se va crea 1 intrare."', async () => {
    const food = fakeFood();
    const source = food.seed({ journalDate: SOURCE_DAY, energyValue: '90' });
    const { user } = open(food, source.id, width);
    const dialog = await openDialog(user);
    await addDate(user, dialog, '2026-12-09');
    expect(within(dialog).getByText(t('food.repeat.countOne'))).toBeTruthy();
  });

  test('T-229 the source day and a date picked twice are refused with a message; nothing is added', async () => {
    const food = fakeFood();
    const source = food.seed({ journalDate: SOURCE_DAY, energyValue: '90' });
    const { user } = open(food, source.id, width);
    const dialog = await openDialog(user);
    await addDate(user, dialog, SOURCE_DAY);
    expect(await within(dialog).findByText(t('food.repeat.sameDay'))).toBeTruthy();
    expect(within(dialog).getAllByText(t('food.repeat.none')).length).toBeGreaterThan(0);
    expect(within(dialog).queryAllByRole('listitem')).toHaveLength(0);
    await addDate(user, dialog, '2026-12-09');
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(1);
    await addDate(user, dialog, '2026-12-09');
    expect(await within(dialog).findByText(t('food.repeat.duplicate'))).toBeTruthy();
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(1);
  });

  test('T-195 the eighth date is refused: at 7 the field is read-only and "Adaugă ziua" is blocked; the list is not cut', async () => {
    const food = fakeFood();
    const source = food.seed({ journalDate: SOURCE_DAY, energyValue: '90' });
    const { user } = open(food, source.id, width);
    const dialog = await openDialog(user);
    for (let day = 8; day <= 14; day += 1) await addDate(user, dialog, `2026-12-${String(day).padStart(2, '0')}`);
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(7);
    expect(within(dialog).getByText(t('food.repeat.countMany', { n: '7' }))).toBeTruthy();
    expect((within(dialog).getByLabelText(t('food.repeat.date')) as HTMLInputElement).readOnly).toBe(true);
    const add = within(dialog).getByRole('button', { name: t('food.repeat.add') });
    expect(add.getAttribute('aria-disabled')).toBe('true');
    expect(within(dialog).getAllByText(t('food.repeat.limit', { max: '7' })).length).toBeGreaterThan(0);
    await user.click(add);
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(7);
    // Removing one date frees the field again.
    await user.click(
      within(dialog).getByRole('button', { name: new RegExp(`^${t('food.repeat.remove', { date: '8 dec' })}`) }),
    );
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(6);
    expect((within(dialog).getByLabelText(t('food.repeat.date')) as HTMLInputElement).readOnly).toBe(false);
  });

  test('T-315 a double tap on Confirm sends one command', async () => {
    const food = fakeFood();
    const source = food.seed({ journalDate: SOURCE_DAY, energyValue: '90' });
    const { user } = open(food, source.id, width);
    const dialog = await openDialog(user);
    await addDate(user, dialog, '2026-12-09');
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => (release = resolve));
    const send = food.repeatFoodEntry.bind(food);
    food.repeatFoodEntry = async (input, opts) => {
      await gate;
      return send(input, opts);
    };
    const confirm = within(dialog).getByRole('button', { name: t('food.repeat.confirm') });
    await user.dblClick(confirm);
    release();
    expect(await screen.findByText(t('food.repeat.savedOne'))).toBeTruthy();
    expect(repeats(food)).toHaveLength(1);
    expect([...food.entries.values()].filter((e) => e.copiedFrom === source.id)).toHaveLength(1);
  });

  test('T-121 an unconfirmed save keeps the dates and the retry sends the same operation id; one set of copies', async () => {
    const food = fakeFood();
    const source = food.seed({ journalDate: SOURCE_DAY, energyValue: '90' });
    const { user } = open(food, source.id, width);
    const dialog = await openDialog(user);
    await addDate(user, dialog, '2026-12-09');
    await addDate(user, dialog, '2026-12-10');
    food.dropAcks = 1;
    await user.click(within(dialog).getByRole('button', { name: t('food.repeat.confirm') }));
    expect(await within(dialog).findByRole('alert')).toBeTruthy();
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(2);
    expect(within(dialog).getByText(t('food.repeat.countMany', { n: '2' }))).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: t('food.repeat.confirm') }));
    expect(await screen.findByText(t('food.repeat.savedMany', { n: '2' }))).toBeTruthy();
    const sends = repeats(food);
    expect(sends).toHaveLength(2);
    expect(sends[0]?.operationId).toBeTruthy();
    expect(sends[1]?.operationId).toBe(sends[0]?.operationId);
    expect([...food.entries.values()].filter((e) => e.copiedFrom === source.id)).toHaveLength(2);
  });

  test('a failed save (offline) keeps the dates and shows the message', async () => {
    const food = fakeFood();
    const source = food.seed({ journalDate: SOURCE_DAY, energyValue: '90' });
    const { user } = open(food, source.id, width);
    const dialog = await openDialog(user);
    await addDate(user, dialog, '2026-12-09');
    food.offline = true;
    await user.click(within(dialog).getByRole('button', { name: t('food.repeat.confirm') }));
    expect(await within(dialog).findByText(t('error.offlineWrite'))).toBeTruthy();
    expect(within(dialog).getAllByRole('listitem')).toHaveLength(1);
    expect([...food.entries.values()].filter((e) => e.copiedFrom === source.id)).toHaveLength(0);
  });

  test('Cancel stores nothing and closes the dialog', async () => {
    const food = fakeFood();
    const source = food.seed({ journalDate: SOURCE_DAY, energyValue: '90' });
    const { user } = open(food, source.id, width);
    const dialog = await openDialog(user);
    await addDate(user, dialog, '2026-12-09');
    await user.click(within(dialog).getByRole('button', { name: t('action.cancel') }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: t('food.repeat.title') })).toBeNull());
    expect(repeats(food)).toHaveLength(0);
    expect(food.entries.size).toBe(1);
  });

  test('T-125 an energy-only source is repeated as an energy-only entry on each date', async () => {
    const food = fakeFood();
    const source = food.seed({
      journalDate: SOURCE_DAY,
      energyValue: '500',
      route: 'energy_only',
      basis: 'whole_portion',
    });
    const { user } = open(food, source.id, width);
    const dialog = await openDialog(user);
    await addDate(user, dialog, '2026-12-09');
    await addDate(user, dialog, '2026-12-10');
    await addDate(user, dialog, '2026-12-11');
    await user.click(within(dialog).getByRole('button', { name: t('food.repeat.confirm') }));
    expect(await screen.findByText(t('food.repeat.savedMany', { n: '3' }))).toBeTruthy();
    const copies = [...food.entries.values()].filter((e) => e.copiedFrom === source.id);
    expect(copies).toHaveLength(3);
    for (const copy of copies) {
      expect(copy.route).toBe('energy_only');
      expect(copy.energyValue).toBe('500');
    }
  });
});
