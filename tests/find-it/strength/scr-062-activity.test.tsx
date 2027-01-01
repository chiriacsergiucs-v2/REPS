// SCR-062 Activity (RT-38, Task 88; ADR-030) at 390 and 1280 px: an empty day shows the empty text and no zero; add,
// edit and delete show in the list for the date, Undo restores; an invalid value shows its typed message next to the
// field; an unconfirmed save shows Retry with the same operation id; a stale revision shows the conflict panel; no
// horizontal scroll (T-194, T-195, T-196). The activity server is an in-memory fake with the ActivityServer interface.
import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';
import type { ActivityServer } from '@reps/domain-strength/data';
import type { ActivityEntry, ActivityInput } from '@reps/domain-strength/model';
import { t } from '@reps/i18n';
import { tActivity } from '../../../packages/i18n/src/ro-activity.ts';
import type { AccountId, OperationId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import type { CivilDate, Instant } from '@reps/shared/time';
import { fakeStrength } from '../fakes/strength.ts';
import { CLIENT, WIDTHS } from '../setup.tsx';
import { renderStrength, resetStrength, setOnline } from './strength-render.tsx';
import { rowName } from '../../row-name.ts';
import '../modules/strength.ts';

afterEach(async () => {
  setOnline(true);
  await resetStrength();
});

type Fault = 'unconfirmed' | 'stale' | 'invalid' | 'offline' | null;

function fakeActivity(seed: ActivityEntry[] = []) {
  const rows = new Map<Uuid, ActivityEntry>(seed.map((e) => [e.id, e]));
  let counter = 0;
  const state = {
    fault: null as Fault,
    logOperationIds: [] as OperationId[],
    deleteCalls: [] as { deleted: boolean }[],
    listCalls: 0,
  };
  const store = (id: Uuid, entry: ActivityInput, revision: number): ActivityEntry => {
    const row: ActivityEntry = { ...entry, id, clientId: CLIENT.id as AccountId, revision, deletedAt: null };
    rows.set(id, row);
    return row;
  };
  const server: ActivityServer = {
    async logActivity(input, { operationId }) {
      state.logOperationIds.push(operationId);
      const fault = state.fault;
      if (fault === 'offline') return err({ kind: 'offline' });
      if (fault === 'invalid') return err({ kind: 'invalid', field: 'kind', code: 'required' });
      if (fault === 'unconfirmed') {
        state.fault = null; // the server committed and the answer was lost; the retry replays it
        store(`bbbbbbbb-0000-4000-8000-${String(++counter).padStart(12, '0')}` as Uuid, input, 1);
        return err({ kind: 'unconfirmed' });
      }
      const replay = [...rows.values()].find((r) => r.kind === input.kind && r.revision === 1 && fault === null);
      if (replay && state.logOperationIds.filter((o) => o === operationId).length > 1) return ok(replay);
      return ok(store(`bbbbbbbb-0000-4000-8000-${String(++counter).padStart(12, '0')}` as Uuid, input, 1));
    },
    async reviseActivity({ activityId, baseRevision, entry }) {
      const current = rows.get(activityId);
      if (!current) return err({ kind: 'not_found' });
      if (state.fault === 'stale' || current.revision !== baseRevision) {
        state.fault = null;
        const newer = store(activityId, { ...current, kind: 'Alergare (din alt loc)' }, current.revision + 1);
        return err({ kind: 'stale_revision', currentRevision: newer.revision, current: newer });
      }
      return ok(store(activityId, entry, current.revision + 1));
    },
    async setActivityDeleted({ activityId, deleted }) {
      state.deleteCalls.push({ deleted });
      const current = rows.get(activityId);
      if (!current) return err({ kind: 'not_found' });
      const next: ActivityEntry = {
        ...current,
        revision: current.revision + 1,
        deletedAt: deleted ? ('2026-12-08T10:00:00.000Z' as Instant) : null,
      };
      rows.set(activityId, next);
      return ok(next);
    },
    async listActivities(from, to) {
      state.listCalls += 1;
      return ok(
        [...rows.values()].filter((r) => r.deletedAt === null && r.activityDate >= from && r.activityDate <= to),
      );
    },
  };
  return { server, state, rows };
}

const walk = (date: string, over: Partial<ActivityInput> = {}): ActivityEntry => ({
  id: 'cccccccc-0000-4000-8000-000000000001' as Uuid,
  clientId: CLIENT.id as AccountId,
  revision: 1,
  deletedAt: null,
  activityDate: date as CivilDate,
  kind: 'Mers',
  durationSeconds: 1800,
  distanceM: null,
  steps: null,
  note: null,
  ...over,
});

const open = (width: 390 | 1280, activity: ActivityServer) =>
  renderStrength({ route: '/antrenamente/activitate', width, strength: fakeStrength(), data: { activity } });

describe.each(WIDTHS)('SCR-062 Activity at %i px', (width) => {
  test('T-194 an empty day shows the empty text and no zero; no horizontal scroll (T-195)', async () => {
    const { server } = fakeActivity();
    open(width, server);
    expect(await screen.findByText(tActivity('activity.empty'))).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: tActivity('activity.title') })).toBeTruthy();
    expect(screen.queryByText(/^0$/)).toBeNull();
    expect(within(screen.getByRole('main')).queryByRole('list')).toBeNull();
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });

  test('T-194 add shows the entry in the list for its date and confirms with a toast', async () => {
    const { server } = fakeActivity();
    const { user } = open(width, server);
    await user.click(await screen.findByRole('button', { name: tActivity('activity.add') }));
    await user.type(screen.getByLabelText(tActivity('activity.field.kind')), 'Alergare');
    await user.type(screen.getByLabelText(tActivity('activity.field.minutes')), '30');
    await user.type(screen.getByLabelText(tActivity('activity.field.steps')), '5000');
    await user.click(screen.getByRole('button', { name: t('action.save') }));
    const list = await within(screen.getByRole('main')).findByRole('list');
    expect(within(list).getByText('Alergare')).toBeTruthy();
    expect(within(list).getByText(/30 min/)).toBeTruthy();
    expect(within(list).getByText(/5\.000 de pași/)).toBeTruthy();
    expect(screen.getByText(tActivity('activity.saved'))).toBeTruthy();
    expect(screen.queryByText(tActivity('activity.empty'))).toBeNull();
  });

  test('T-194 edit replaces the values in the list', async () => {
    const { server } = fakeActivity([walk('2026-12-08')]);
    const { user } = open(width, server);
    await user.click(await screen.findByRole('button', { name: rowName('action.edit') }));
    expect(screen.getByRole('heading', { name: tActivity('activity.form.editTitle') })).toBeTruthy();
    const kind = screen.getByLabelText(tActivity('activity.field.kind'));
    await user.clear(kind);
    await user.type(kind, 'Înot');
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    const list = await within(screen.getByRole('main')).findByRole('list');
    expect(within(list).getByText('Înot')).toBeTruthy();
    expect(within(list).queryByText('Mers')).toBeNull();
  });

  test('T-194 delete asks to confirm, leaves the list and Undo restores it', async () => {
    const { server, state } = fakeActivity([walk('2026-12-08')]);
    const { user } = open(width, server);
    await user.click(await screen.findByRole('button', { name: rowName('action.delete') }));
    await user.click(await screen.findByRole('button', { name: tActivity('activity.deleteConfirm') }));
    expect(await screen.findByText(tActivity('activity.empty'))).toBeTruthy();
    expect(screen.getByText(tActivity('activity.deleted'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.undoDelete') }));
    const list = await within(screen.getByRole('main')).findByRole('list');
    expect(within(list).getByText('Mers')).toBeTruthy();
    expect(state.deleteCalls).toEqual([{ deleted: true }, { deleted: false }]);
  });

  test('T-196 an entry of another date is not in the list of this day', async () => {
    const { server } = fakeActivity([walk('2026-12-01')]);
    open(width, server);
    expect(await screen.findByText(tActivity('activity.empty'))).toBeTruthy();
    expect(screen.queryByText('Mers')).toBeNull();
  });

  test('T-196 an invalid value shows its typed message next to the field and nothing is sent', async () => {
    const { server, state } = fakeActivity();
    const { user } = open(width, server);
    await user.click(await screen.findByRole('button', { name: tActivity('activity.add') }));
    await user.click(screen.getByRole('button', { name: t('action.save') }));
    const kind = screen.getByLabelText(tActivity('activity.field.kind'));
    expect(kind.getAttribute('aria-invalid')).toBe('true');
    expect(kind.getAttribute('aria-describedby')).toBeTruthy();
    expect(screen.getByText(tActivity('activity.kindRequired'))).toBeTruthy();
    expect(screen.getByText(tActivity('activity.measuresRequired'))).toBeTruthy();
    await user.type(kind, 'Mers');
    await user.type(screen.getByLabelText(tActivity('activity.field.steps')), '-5');
    await user.click(screen.getByRole('button', { name: t('action.save') }));
    expect(screen.getAllByText(tActivity('activity.notNegative')).length).toBeGreaterThan(0);
    expect(state.logOperationIds).toHaveLength(0);
  });

  test('T-196 the server answer "invalid" shows the same typed message next to its field', async () => {
    const { server, state } = fakeActivity();
    state.fault = 'invalid';
    const { user } = open(width, server);
    await user.click(await screen.findByRole('button', { name: tActivity('activity.add') }));
    await user.type(screen.getByLabelText(tActivity('activity.field.kind')), 'Mers');
    await user.type(screen.getByLabelText(tActivity('activity.field.steps')), '10');
    await user.click(screen.getByRole('button', { name: t('action.save') }));
    expect(await screen.findByText(tActivity('activity.kindRequired'))).toBeTruthy();
    expect(screen.getByLabelText(tActivity('activity.field.kind')).getAttribute('aria-invalid')).toBe('true');
  });

  test('T-194 an unconfirmed save shows Retry, and the retry carries the same operation id', async () => {
    const { server, state } = fakeActivity();
    state.fault = 'unconfirmed';
    const { user } = open(width, server);
    await user.click(await screen.findByRole('button', { name: tActivity('activity.add') }));
    await user.type(screen.getByLabelText(tActivity('activity.field.kind')), 'Mers');
    await user.type(screen.getByLabelText(tActivity('activity.field.steps')), '10');
    await user.click(screen.getByRole('button', { name: t('action.save') }));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    await waitFor(() => expect(state.logOperationIds).toHaveLength(2));
    expect(state.logOperationIds[1]).toBe(state.logOperationIds[0]);
    expect(await screen.findByText(tActivity('activity.saved'))).toBeTruthy();
    const list = await within(screen.getByRole('main')).findByRole('list');
    expect(within(list).getAllByText('Mers')).toHaveLength(1);
  });

  test('T-196 offline the save shows the offline message', async () => {
    const { server, state } = fakeActivity();
    state.fault = 'offline';
    const { user } = open(width, server);
    await user.click(await screen.findByRole('button', { name: tActivity('activity.add') }));
    await user.type(screen.getByLabelText(tActivity('activity.field.kind')), 'Mers');
    await user.type(screen.getByLabelText(tActivity('activity.field.steps')), '10');
    await user.click(screen.getByRole('button', { name: t('action.save') }));
    expect(await screen.findByText(t('error.offlineWrite'))).toBeTruthy();
  });

  test('T-194 a stale revision shows the conflict panel with both versions', async () => {
    const { server } = fakeActivity([walk('2026-12-08', { kind: 'Alergare' })]);
    const { user } = open(width, server);
    await user.click(await screen.findByRole('button', { name: rowName('action.edit') }));
    // Another device changes the entry before this save: the base revision is stale.
    await server.reviseActivity(
      { activityId: walk('2026-12-08').id, baseRevision: 1, entry: { ...walk('2026-12-08'), kind: 'Biciclete' } },
      { operationId: 'dddddddd-0000-4000-8000-000000000001' as OperationId, accountId: CLIENT.id as AccountId },
    );
    const kind = screen.getByLabelText(tActivity('activity.field.kind'));
    await user.clear(kind);
    await user.type(kind, 'Înot');
    await user.click(screen.getByRole('button', { name: t('action.saveChanges') }));
    expect(await screen.findByText(t('conflict.title'))).toBeTruthy();
    expect(screen.getByRole('heading', { name: t('conflict.current') })).toBeTruthy();
    expect(screen.getByRole('heading', { name: t('conflict.mine') })).toBeTruthy();
    expect(screen.getByText(/Înot/)).toBeTruthy();
    expect(screen.getByRole('button', { name: t('conflict.reapply') })).toBeTruthy();
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
  });
});
