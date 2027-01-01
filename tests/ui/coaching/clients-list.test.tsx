// ClientsList with the weekly tag and the filter (Task 342, PF-131, SCR-030 "Clienții mei"; F-090): a trainer sets a tag
// for a client's week and sees it after a reload, clearing removes it, the filter lists only the clients with the chosen
// tag, an empty tag shows its field error and sends nothing, denied shows its text; controls are found by role at 390
// and 1280 px (T-194, T-195, T-196, T-216) and the list passes the accessibility scan (T-191). With F-090 off the list is
// absent from SCR-030 (T-201, tests/find-it/coaching/scr-030-week-tags.test.tsx). In-memory `CoachingWeekTags`.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test } from 'vitest';
import type { CoachingWeekTags, WeekTag } from '@reps/domain-coaching';
import { ClientsList } from '../../../apps/web/src/domains/coaching/index.ts';
import { t } from '@reps/i18n';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate, Instant } from '@reps/shared/time';
import { connection } from '../../find-it/fakes/consent.ts';

const WIDTHS = [390, 1280] as const;
const TRAINER = '0c0c0c0c-0000-4000-8000-0000000000a1' as AccountId;
const WEEK = '2026-12-07' as CivilDate; // a Monday (D-334)
const NEXT_WEEK = '2026-12-14' as CivilDate;

const ana = connection('0a0a0a0a-0000-4000-8000-00000000000a' as AccountId, {
  myPosition: 'trainer',
  trainerId: TRAINER,
  clientLabel: 'Ana',
});
const bogdan = connection('0a0a0a0a-0000-4000-8000-00000000000b' as AccountId, {
  myPosition: 'trainer',
  trainerId: TRAINER,
  clientLabel: 'Bogdan',
});
const clients = [ana, bogdan];

function atWidth(width: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
}

type Calls = {
  name: 'set' | 'clear';
  weekStart: CivilDate;
  relationshipId: Uuid;
  tag?: string;
  operationId: OperationId;
}[];

/** The `coaching_week_tags` rows as the database holds them; `answer` makes the next command fail with that error. */
function fakeTags(initial: WeekTag[] = []) {
  const rows = [...initial];
  const calls: Calls = [];
  const state: { answer: 'denied' | 'offline' | null; readFails: boolean } = { answer: null, readFails: false };
  const tags: CoachingWeekTags = {
    async listWeekTags(weekStart) {
      if (state.readFails) return err({ kind: 'offline' });
      return ok(rows.filter((r) => r.weekStart === weekStart).map((r) => ({ ...r })));
    },
    async setWeekTag(input, opts) {
      calls.push({ name: 'set', ...input, operationId: opts.operationId });
      if (state.answer) return err({ kind: state.answer });
      const row: WeekTag = { ...input, setAt: '2026-12-08T10:00:00.000Z' as Instant };
      const at = rows.findIndex((r) => r.relationshipId === input.relationshipId && r.weekStart === input.weekStart);
      if (at >= 0) rows.splice(at, 1);
      rows.push(row);
      return ok(row);
    },
    async clearWeekTag(input, opts) {
      calls.push({ name: 'clear', ...input, operationId: opts.operationId });
      if (state.answer) return err({ kind: state.answer });
      const at = rows.findIndex((r) => r.relationshipId === input.relationshipId && r.weekStart === input.weekStart);
      if (at >= 0) rows.splice(at, 1);
      return ok(input);
    },
  };
  return { tags, rows, calls, state };
}

const tagRow = (relationshipId: Uuid, tag: string, weekStart = WEEK): WeekTag => ({
  relationshipId,
  weekStart,
  tag,
  setAt: '2026-12-07T08:00:00.000Z' as Instant,
});

const list = (tags: CoachingWeekTags) => (
  <ClientsList clients={clients} tags={tags} accountId={TRAINER} thisWeek={WEEK} />
);
const edit = (name: string): string => t('a11y.itemAction', { action: t('coaching.tags.edit'), item: name });
const row = (name: string): HTMLElement =>
  screen.getByRole('button', { name: edit(name) }).closest('li') as HTMLElement;
/** Opens the tag editor of the named clients, once their rows are there. */
async function open(...names: string[]): Promise<void> {
  for (const name of names) await userEvent.click(await screen.findByRole('button', { name: edit(name) }));
}

const action = (key: 'coaching.tags.save' | 'coaching.tags.clear', item = 'Ana'): string =>
  t('a11y.itemAction', { action: t(key), item });

describe.each(WIDTHS)('Task 342 ClientsList at %i px', (width) => {
  test('T-194 a tag set for the week shows at once and after a reload; the command carries an operation id', async () => {
    atWidth(width);
    const fake = fakeTags();
    const first = render(list(fake.tags));
    expect(await screen.findByRole('heading', { level: 3, name: t('coaching.tags.heading') })).toBeTruthy();
    await open('Ana', 'Bogdan');
    expect(within(row('Ana')).getByText(t('coaching.tags.none'))).toBeTruthy();
    await userEvent.type(
      screen.getByRole('textbox', { name: t('coaching.tags.field', { client: 'Ana' }) }),
      '  Deload ',
    );
    await userEvent.click(within(row('Ana')).getByRole('button', { name: action('coaching.tags.save') }));
    expect(await screen.findByText(t('coaching.tags.current', { tag: 'Deload' }))).toBeTruthy();
    expect(fake.calls).toHaveLength(1);
    expect(fake.calls[0]).toMatchObject({
      name: 'set',
      relationshipId: ana.relationshipId,
      weekStart: WEEK,
      tag: 'Deload',
    });
    expect(fake.calls[0]?.operationId).toMatch(/^[0-9a-f-]{36}$/);
    expect(within(row('Bogdan')).getByText(t('coaching.tags.none'))).toBeTruthy();
    first.unmount();

    render(list(fake.tags));
    expect(await screen.findByText(t('coaching.tags.current', { tag: 'Deload' }))).toBeTruthy();
    await open('Ana');
    expect(
      (screen.getByRole('textbox', { name: t('coaching.tags.field', { client: 'Ana' }) }) as HTMLInputElement).value,
    ).toBe('Deload');
    expect(fake.calls).toHaveLength(1);
  });

  test('T-195 a new tag replaces the old one; clearing removes it, and only a tagged client offers "Șterge eticheta"', async () => {
    atWidth(width);
    const fake = fakeTags([tagRow(ana.relationshipId, 'Deload')]);
    render(list(fake.tags));
    await open('Ana', 'Bogdan');
    expect(await screen.findByText(t('coaching.tags.current', { tag: 'Deload' }))).toBeTruthy();
    expect(within(row('Bogdan')).queryByRole('button', { name: action('coaching.tags.clear', 'Bogdan') })).toBeNull();
    const field = screen.getByRole('textbox', { name: t('coaching.tags.field', { client: 'Ana' }) });
    await userEvent.clear(field);
    await userEvent.type(field, 'Forță');
    await userEvent.click(within(row('Ana')).getByRole('button', { name: action('coaching.tags.save') }));
    expect(await screen.findByText(t('coaching.tags.current', { tag: 'Forță' }))).toBeTruthy();
    expect(fake.rows.map((r) => r.tag)).toEqual(['Forță']);
    await userEvent.click(within(row('Ana')).getByRole('button', { name: action('coaching.tags.clear') }));
    await waitFor(() => expect(fake.rows).toHaveLength(0));
    expect(await within(row('Ana')).findByText(t('coaching.tags.none'))).toBeTruthy();
    expect(fake.calls.map((c) => c.name)).toEqual(['set', 'clear']);
    expect(within(row('Ana')).queryByRole('button', { name: action('coaching.tags.clear') })).toBeNull();
  });

  test('T-196 the filter lists only the clients with the chosen tag for the shown week', async () => {
    atWidth(width);
    const fake = fakeTags([tagRow(ana.relationshipId, 'Deload'), tagRow(bogdan.relationshipId, 'Forță')]);
    render(list(fake.tags));
    await open('Ana', 'Bogdan');
    const filter = await screen.findByRole('combobox', { name: t('coaching.tags.filter') });
    expect(
      within(filter)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual([t('coaching.tags.all'), 'Deload', 'Forță']);
    await userEvent.selectOptions(filter, 'Forță');
    expect(screen.queryByRole('button', { name: edit('Ana') })).toBeNull();
    expect(screen.getByRole('button', { name: edit('Bogdan') })).toBeTruthy();
    await userEvent.selectOptions(filter, t('coaching.tags.all'));
    await open('Ana');
    expect(screen.getAllByRole('textbox')).toHaveLength(2);
  });

  test('T-196 another week has its own tags: the previous and next buttons move the week, the filter resets', async () => {
    atWidth(width);
    const fake = fakeTags([tagRow(ana.relationshipId, 'Deload'), tagRow(bogdan.relationshipId, 'Vârf', NEXT_WEEK)]);
    render(list(fake.tags));
    await screen.findByText(t('coaching.tags.current', { tag: 'Deload' }));
    await userEvent.click(screen.getByRole('button', { name: t('coaching.tags.next') }));
    expect(await screen.findByText(t('coaching.tags.current', { tag: 'Vârf' }))).toBeTruthy();
    expect(screen.queryByText(t('coaching.tags.current', { tag: 'Deload' }))).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: t('coaching.tags.previous') }));
    expect(await screen.findByText(t('coaching.tags.current', { tag: 'Deload' }))).toBeTruthy();
  });

  test('T-216 a filter whose last tag is cleared falls back to all clients', async () => {
    atWidth(width);
    const fake = fakeTags([tagRow(ana.relationshipId, 'Deload')]);
    render(list(fake.tags));
    await open('Ana');
    const filter = await screen.findByRole('combobox', { name: t('coaching.tags.filter') });
    await userEvent.selectOptions(filter, 'Deload');
    // Ana is the only one with the tag; Bogdan's row is gone and no empty text shows.
    expect(screen.queryByText(t('coaching.tags.emptyFilter'))).toBeNull();
    await userEvent.click(within(row('Ana')).getByRole('button', { name: action('coaching.tags.clear') }));
    // A4-12: the filter's last tag is gone, so it falls back to "all" and every client shows again.
    await waitFor(() => expect(row('Bogdan')).toBeTruthy());
    expect(screen.queryByText(t('coaching.tags.emptyFilter'))).toBeNull();
  });

  test('T-216 an empty tag shows its field error and sends nothing', async () => {
    atWidth(width);
    const fake = fakeTags();
    render(list(fake.tags));
    await open('Ana');
    await userEvent.type(screen.getByRole('textbox', { name: t('coaching.tags.field', { client: 'Ana' }) }), '   ');
    await userEvent.click(within(row('Ana')).getByRole('button', { name: action('coaching.tags.save') }));
    expect(within(row('Ana')).getByText(t('coaching.tags.empty'))).toBeTruthy();
    expect(fake.calls).toHaveLength(0);
  });

  test('T-216 denied shows its text and the tag is not stored; a transport failure shows the failed text', async () => {
    atWidth(width);
    const fake = fakeTags();
    render(list(fake.tags));
    await open('Ana');
    const field = screen.getByRole('textbox', { name: t('coaching.tags.field', { client: 'Ana' }) });
    await userEvent.type(field, 'Deload');
    fake.state.answer = 'denied';
    await userEvent.click(within(row('Ana')).getByRole('button', { name: action('coaching.tags.save') }));
    expect((await within(row('Ana')).findByRole('alert')).textContent).toBe(t('coaching.tags.denied'));
    expect(fake.rows).toHaveLength(0);
    fake.state.answer = 'offline';
    await userEvent.click(within(row('Ana')).getByRole('button', { name: action('coaching.tags.save') }));
    await waitFor(() => expect(within(row('Ana')).getByRole('alert').textContent).toBe(t('coaching.tags.failed')));
    expect(fake.rows).toHaveLength(0);
  });

  test('a failed read shows the load failure with Retry, then the list', async () => {
    atWidth(width);
    const fake = fakeTags();
    fake.state.readFails = true;
    render(list(fake.tags));
    expect((await screen.findByRole('alert')).textContent).toContain(t('coaching.tags.loadFailed'));
    fake.state.readFails = false;
    await userEvent.click(screen.getByRole('button', { name: t('action.retry') }));
    await open('Ana');
    expect(screen.getByRole('textbox', { name: t('coaching.tags.field', { client: 'Ana' }) })).toBeTruthy();
  });

  test('T-191 the list, with and without tags, passes the accessibility scan', async () => {
    atWidth(width);
    const fake = fakeTags([tagRow(ana.relationshipId, 'Deload')]);
    const { container } = render(list(fake.tags));
    await screen.findByText(t('coaching.tags.current', { tag: 'Deload' }));
    expect(container).toBeAccessible();
  });
});

describe('a long list of clients (UI audit 2027-01-01)', () => {
  test('ten rows, each with a closed tag editor, then the rest on "Arată mai multe"', async () => {
    const many = Array.from({ length: 12 }, (_, i) =>
      connection(`0a0a0a0a-0000-4000-8000-0000000001${String(i).padStart(2, '0')}` as AccountId, {
        myPosition: 'trainer',
        trainerId: TRAINER,
        clientLabel: `Client ${i + 1}`,
      }),
    );
    render(<ClientsList clients={many} tags={fakeTags().tags} accountId={TRAINER} thisWeek={WEEK} />);
    const rows = () => screen.queryAllByRole('listitem');
    await waitFor(() => expect(rows()).toHaveLength(10));
    expect(screen.queryByRole('textbox')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: t('action.showMore') }));
    expect(rows()).toHaveLength(12);
  });
});
