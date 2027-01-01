// Test catch-up for Task 141 (SCR-072 personal foods, F-099; T-191, T-194, T-196, T-198, T-201) and the screen part of
// Task 194 (serving controls, F-030); the rows of planning/test-gaps.md. The adapters are the app's own objects with
// their calls replaced by an in-memory store that answers once per operation id, as the save commands do (ADR-010).
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { PersonalFood, Serving } from '@reps/domain-food';
import { err, ok } from '@reps/shared/result';
import { foodPersonalFoods, foodServings } from '../../../apps/web/src/domains/food/index.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS, type Width } from '../setup.tsx';
import '../modules/food.ts';

const ROUTE = '/mancare/alimente-proprii';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

type Sent = { operationId: string; input: Record<string, unknown> };

/** The server side of both commands. `dropAcks` stores the write and loses the answer. */
function server(seed: { name: string; basis: PersonalFood['basis']; energy: string }[] = []) {
  const foods: PersonalFood[] = [];
  const servings: Serving[] = [];
  const sent = { food: [] as Sent[], serving: [] as Sent[] };
  const receipts = new Map<string, unknown>();
  const state = { dropAcks: 0 };
  const add = (value: Record<string, unknown>) => {
    const food = { id: `f${foods.length + 1}`, clientId: CLIENT.id, revision: 1, ...value } as unknown as PersonalFood;
    foods.push(food);
    return food;
  };
  for (const s of seed) add({ name: s.name, basis: s.basis, energyUnit: 'kcal', energyValue: s.energy });
  const once = <T,>(operationId: string, apply: () => T) => {
    if (!receipts.has(operationId)) receipts.set(operationId, apply());
    if (state.dropAcks > 0) {
      state.dropAcks -= 1;
      return err({ kind: 'unconfirmed' as const });
    }
    return ok(receipts.get(operationId) as T);
  };
  vi.spyOn(foodPersonalFoods, 'listPersonalFoods').mockImplementation(async () => ok([...foods]));
  vi.spyOn(foodPersonalFoods, 'savePersonalFood').mockImplementation(async (input, opts) => {
    sent.food.push({ operationId: opts.operationId, input: input as never });
    return once(opts.operationId, () => add(input as never));
  });
  vi.spyOn(foodServings, 'listServings').mockImplementation(async () => ok([...servings]));
  vi.spyOn(foodServings, 'saveServing').mockImplementation(async (input, opts) => {
    sent.serving.push({ operationId: opts.operationId, input: input as never });
    return once(opts.operationId, () => {
      const serving = { id: `s${servings.length + 1}`, clientId: CLIENT.id, revision: 1, ...input } as never;
      servings.push(serving);
      return serving as Serving;
    });
  });
  return { foods, servings, sent, state };
}

const open = (width: Width, theme: 'light' | 'dark' = 'light') =>
  renderApp({ route: ROUTE, width, theme, account: CLIENT });
type User = ReturnType<typeof open>['user'];

const saveButton = () => screen.getByRole('button', { name: t('food.personal.save') });
const radio = (name: string) => screen.getByRole('radio', { name });

async function fill(user: User, name: string, energy: string) {
  await user.type(await screen.findByRole('textbox', { name: t('food.personal.name') }), name);
  await user.click(radio(t('food.basis.per100g')));
  await user.type(screen.getByRole('textbox', { name: t('food.personal.energyValue') }), energy);
  await user.click(radio(t('food.unit.kcal')));
}

describe.each(WIDTHS)('SCR-072 personal foods at %i px', (width) => {
  test.each(['light', 'dark'] as const)(
    'T-198 T-194 a created food is listed and still there after a reload (%s)',
    async (theme) => {
      const db = server();
      const first = open(width, theme);
      expect(await screen.findByRole('heading', { level: 1, name: t('food.personal.title') })).toBeTruthy();
      expect(await screen.findByText(t('food.personal.empty'))).toBeTruthy();
      expectHeadingOutline();
      await fill(first.user, 'Ovăz integral', '380');
      await first.user.type(screen.getByRole('textbox', { name: t('food.personal.protein') }), '13,5');
      await first.user.click(saveButton());
      expect(await screen.findByText(t('food.personal.saved'))).toBeTruthy();
      expect(db.sent.food[0]?.input).toMatchObject({ basis: 'per_100_g', energyValue: '380', proteinPerBasis: '13.5' });
      first.unmount();
      open(width, theme);
      const row = (await screen.findByText('Ovăz integral')).closest('li') as HTMLElement;
      const meta = t('food.personal.rowMeta', { energy: `380 ${t('food.unit.kcal')}`, basis: t('food.basis.per100g') });
      expect(within(row).getByText(meta)).toBeTruthy();
    },
  );

  test('Save stays blocked with its reason until the basis is chosen; nothing is sent', async () => {
    const db = server();
    const { user } = open(width);
    await screen.findByText(t('food.personal.empty'));
    expect(saveButton().getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText(t('food.personal.basisNeeded'))).toBeTruthy();
    await user.click(saveButton());
    expect(db.sent.food).toHaveLength(0);
    await user.click(radio(t('food.basis.per100ml')));
    expect(saveButton().getAttribute('aria-disabled')).toBeNull();
  });

  test('each refused field shows its own message and nothing is clamped or sent', async () => {
    const db = server();
    const { user } = open(width);
    await user.click(await screen.findByRole('radio', { name: t('food.basis.per100g') }));
    await user.type(screen.getByRole('textbox', { name: t('food.personal.energyValue') }), '-1');
    await user.type(screen.getByRole('textbox', { name: t('food.personal.protein') }), '-2');
    await user.click(saveButton());
    for (const key of [
      'food.personal.name.required',
      'food.personal.energyValue.required_non_negative',
      'food.personal.proteinPerBasis.non_negative',
      'food.personal.invalid',
    ] as const) {
      expect(screen.getByText(t(key))).toBeTruthy();
    }
    // The unit starts on kcal, so an untouched form has no unit to ask for; the database still refuses a missing one.
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'kcal' }).checked).toBe(true);
    expect((screen.getByRole('textbox', { name: t('food.personal.energyValue') }) as HTMLInputElement).value).toBe(
      '-1',
    );
    expect(db.sent.food).toHaveLength(0);
  });

  test('a lost answer offers Retry with the same operation id, and the food is written once', async () => {
    const db = server();
    db.state.dropAcks = 1;
    const { user } = open(width);
    await fill(user, 'Iaurt', '60');
    await user.click(saveButton());
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(t('food.personal.saved'))).toBeTruthy();
    expect(db.sent.food).toHaveLength(2);
    expect(db.sent.food[1]).toEqual(db.sent.food[0]);
    expect(db.foods).toHaveLength(1);
  });

  test('the form is filled and saved with the keyboard alone', async () => {
    const db = server();
    const { user } = open(width);
    const name = await screen.findByRole('textbox', { name: t('food.personal.name') });
    name.focus();
    const tabTo = async (element: HTMLElement) => {
      for (let i = 0; i < 20 && document.activeElement !== element; i += 1) await user.tab();
      expect(document.activeElement).toBe(element);
    };
    await user.keyboard('Lapte');
    await tabTo(radio(t('food.basis.per100g')));
    await user.keyboard(' ');
    await tabTo(screen.getByRole('textbox', { name: t('food.personal.energyValue') }));
    await user.keyboard('64');
    await tabTo(radio(t('food.unit.kcal')));
    await user.keyboard(' ');
    await tabTo(saveButton());
    await user.keyboard('{Enter}');
    expect(await screen.findByText(t('food.personal.saved'))).toBeTruthy();
    expect(db.foods).toHaveLength(1);
  });

  test('T-201 with F-099 off the route is not found and nothing is read', async () => {
    vi.stubGlobal('__FEATURE_F_099__', false);
    server();
    open(width);
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    expect(foodPersonalFoods.listPersonalFoods).not.toHaveBeenCalled();
  });
});

describe.each(WIDTHS)('F-030 serving controls at %i px', (width) => {
  const one = () => server([{ name: 'Ovăz', basis: 'per_100_g', energy: '380' }]);
  const ofOats = (action: string) => t('a11y.itemAction', { action, item: 'Ovăz' });
  const saveServing = () => screen.getByRole('button', { name: ofOats(t('food.serving.save')) });
  const nameBox = () => screen.getByRole('textbox', { name: t('food.serving.name') });
  const gramsBox = () => screen.getByRole('textbox', { name: t('food.serving.grams') });

  test('the populated list keeps the heading outline', async () => {
    one();
    open(width);
    await screen.findByText(t('food.serving.empty'));
    expectHeadingOutline();
  });

  test('a saved serving shows the energy of its grams', async () => {
    const db = one();
    const { user } = open(width);
    expect(await screen.findByText(t('food.serving.empty'))).toBeTruthy();
    await user.type(nameBox(), 'cană');
    await user.type(gramsBox(), '50');
    await user.click(saveServing());
    expect(await screen.findByText(t('food.serving.saved'))).toBeTruthy();
    const meta = t('food.serving.rowMeta', { grams: '50', energy: `190 ${t('food.unit.kcal')}` });
    expect(await screen.findByText(meta)).toBeTruthy();
    expect(db.sent.serving[0]?.input).toEqual({ foodId: 'f1', name: 'cană', grams: '50' });
  });

  test.each(['0', '-5', 'abc'])('grams "%s" and a missing name are typed refusals; nothing is sent', async (grams) => {
    const db = one();
    const { user } = open(width);
    await screen.findByText(t('food.serving.empty'));
    await user.type(gramsBox(), grams);
    await user.click(saveServing());
    expect(screen.getByText(t('food.serving.name.required'))).toBeTruthy();
    expect(screen.getByText(t('food.serving.grams.positive'))).toBeTruthy();
    expect(screen.getByText(t('food.serving.invalid'))).toBeTruthy();
    expect(db.sent.serving).toHaveLength(0);
  });

  test('a food per 100 mL offers no serving', async () => {
    server([{ name: 'Lapte', basis: 'per_100_ml', energy: '64' }]);
    open(width);
    expect(await screen.findByText(t('food.serving.basis.mass_only'))).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: t('a11y.itemAction', { action: t('food.serving.save'), item: 'Lapte' }) }),
    ).toBeNull();
  });

  test('a lost answer is retried with the same operation id and the serving is written once', async () => {
    const db = one();
    db.state.dropAcks = 1;
    const { user } = open(width);
    await screen.findByText(t('food.serving.empty'));
    await user.type(nameBox(), 'cană');
    await user.type(gramsBox(), '50');
    await user.click(saveServing());
    expect(await screen.findByText(t('food.form.unconfirmed'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: ofOats(t('action.retry')) }));
    expect(await screen.findByText(t('food.serving.saved'))).toBeTruthy();
    expect(db.sent.serving[1]).toEqual(db.sent.serving[0]);
    await waitFor(() => expect(db.servings).toHaveLength(1));
  });

  test('a failed servings read shows an error with retry, not the empty list (Task 194)', async () => {
    one();
    vi.mocked(foodServings.listServings).mockResolvedValueOnce(err({ kind: 'offline' }));
    const { user } = open(width);
    await screen.findByText('Ovăz');
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByText(t('food.serving.empty'))).toBeNull();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(t('food.serving.empty'))).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  test('T-201 with F-030 off the food is listed without serving controls', async () => {
    vi.stubGlobal('__FEATURE_F_030__', false);
    one();
    open(width);
    expect(await screen.findByText('Ovăz')).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: t('a11y.itemAction', { action: t('food.serving.title'), item: 'Ovăz' }) }),
    ).toBeNull();
    expect(foodServings.listServings).not.toHaveBeenCalled();
  });
});
