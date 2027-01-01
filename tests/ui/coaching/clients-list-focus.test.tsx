// Focus in the trainer's client list (audit batch B010, P5-25): clearing a tag removes its button and a filtered row
// leaves after its tag changes; the row's field or the neighbour row takes focus.
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, test } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import type { CoachingWeekTags, WeekTag } from '@reps/domain-coaching';
import { ClientsList } from '../../../apps/web/src/domains/coaching/index.ts';
import { t } from '@reps/i18n';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { ok } from '@reps/shared/result';
import type { CivilDate, Instant } from '@reps/shared/time';
import { connection } from '../../find-it/fakes/consent.ts';

const TRAINER = '0c0c0c0c-0000-4000-8000-0000000000a1' as AccountId;
const WEEK = '2026-12-07' as CivilDate;

const client = (id: string, clientLabel: string) =>
  connection(id as AccountId, { myPosition: 'trainer', trainerId: TRAINER, clientLabel });
const ana = client('0a0a0a0a-0000-4000-8000-00000000000a', 'Ana');
const bogdan = client('0a0a0a0a-0000-4000-8000-00000000000b', 'Bogdan');

beforeEach(() => clearPendingStore());

function fakeTags(initial: WeekTag[]): CoachingWeekTags {
  const rows = [...initial];
  const without = (relationshipId: Uuid) => {
    const at = rows.findIndex((r) => r.relationshipId === relationshipId);
    if (at >= 0) rows.splice(at, 1);
  };
  return {
    async listWeekTags(weekStart) {
      return ok(rows.filter((r) => r.weekStart === weekStart).map((r) => ({ ...r })));
    },
    async setWeekTag(input) {
      const row: WeekTag = { ...input, setAt: '2026-12-08T10:00:00.000Z' as Instant };
      without(input.relationshipId);
      rows.push(row);
      return ok(row);
    },
    async clearWeekTag(input) {
      without(input.relationshipId);
      return ok(input);
    },
  };
}

const tagged = (relationshipId: Uuid, tag: string): WeekTag => ({
  relationshipId,
  weekStart: WEEK,
  tag,
  setAt: '2026-12-07T08:00:00.000Z' as Instant,
});

const field = (name: string) => screen.getByRole('textbox', { name: t('coaching.tags.field', { client: name }) });
const action = (key: 'coaching.tags.save' | 'coaching.tags.clear', item: string) =>
  screen.getByRole('button', { name: t('a11y.itemAction', { action: t(key), item }) });

const edit = (item: string) => t('a11y.itemAction', { action: t('coaching.tags.edit'), item });

describe('ClientsList focus', () => {
  test('clearing a tag focuses the row field', async () => {
    const user = userEvent.setup();
    render(
      <ClientsList
        clients={[ana, bogdan]}
        tags={fakeTags([tagged(ana.relationshipId, 'Deload')])}
        accountId={TRAINER}
        thisWeek={WEEK}
      />,
    );
    await screen.findByText(t('coaching.tags.current', { tag: 'Deload' }));
    await user.click(screen.getByRole('button', { name: edit('Ana') }));
    await user.click(action('coaching.tags.clear', 'Ana'));
    await waitFor(() => expect(screen.queryByText(t('coaching.tags.current', { tag: 'Deload' }))).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(field('Ana')));
  });

  test('a row that leaves the filtered list hands focus to its neighbour', async () => {
    const user = userEvent.setup();
    render(
      <ClientsList
        clients={[ana, bogdan]}
        tags={fakeTags([tagged(ana.relationshipId, 'Deload'), tagged(bogdan.relationshipId, 'Deload')])}
        accountId={TRAINER}
        thisWeek={WEEK}
      />,
    );
    await user.selectOptions(await screen.findByRole('combobox', { name: t('coaching.tags.filter') }), 'Deload');
    await user.click(screen.getByRole('button', { name: edit('Ana') }));
    await user.clear(field('Ana'));
    await user.type(field('Ana'), 'Volum');
    await user.click(action('coaching.tags.save', 'Ana'));
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: t('coaching.tags.field', { client: 'Ana' }) })).toBeNull(),
    );
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: edit('Bogdan') })));
  });
});
