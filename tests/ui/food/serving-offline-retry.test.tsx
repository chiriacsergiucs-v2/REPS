// A retry of an unconfirmed serving save that is refused offline sent nothing: the form stays held and the next retry
// resends the same operation id (BR-019, ADR-010).
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import type { FoodServings, PersonalFood } from '@reps/domain-food';
import { ServingControls } from '../../../apps/web/src/domains/food/ui/ServingControls.tsx';
import { OWNER } from '../../find-it/fakes/food.ts';

test('an offline retry keeps the unconfirmed serving held', async () => {
  const answers = ['unconfirmed', 'offline', 'unconfirmed'];
  const saveServing = vi.fn(async () => ({ ok: false as const, error: { kind: answers.shift() as 'offline' } }));
  const user = userEvent.setup();
  render(
    <ServingControls
      food={{ id: 'f1', name: 'Ovăz', basis: 'per_100_g', energyUnit: 'kcal', energyValue: '380' } as PersonalFood}
      servings={{ saveServing } as unknown as FoodServings}
      list={[]}
      accountId={OWNER}
      online
      onSaved={() => undefined}
      renderLog={() => null}
    />,
  );
  await user.type(screen.getByLabelText(t('food.serving.name')), 'Bol');
  await user.type(screen.getByLabelText(t('food.serving.grams')), '40');
  await user.click(
    screen.getByRole('button', { name: t('a11y.itemAction', { action: t('food.serving.save'), item: 'Ovăz' }) }),
  );
  await user.click(
    screen.getByRole('button', { name: t('a11y.itemAction', { action: t('action.retry'), item: 'Ovăz' }) }),
  );
  expect(screen.getByRole('alert').textContent).toBe(t('error.offlineWrite'));
  await user.click(
    screen.getByRole('button', { name: t('a11y.itemAction', { action: t('action.retry'), item: 'Ovăz' }) }),
  );
  const sent = saveServing.mock.calls as unknown as [unknown, { operationId: string }][];
  expect(sent).toHaveLength(3);
  expect(sent[2]).toEqual(sent[0]);
});
