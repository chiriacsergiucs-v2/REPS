// Tasks 357 and 365 through the real app, with the body adapter replaced by an in-memory fake: a measurement is added,
// edited and deleted by role and Romanian text, a long kind pages, and the screens pass the accessibility scan in the
// light and dark system themes (jsdom loads no style sheet: colour contrast is held by tests/platform/tokens-contrast).
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tBody } from '@reps/i18n/body';
import type { BodyData } from '@reps/domain-body/data';
import type { Measurement } from '@reps/domain-body/model';
import { ok } from '@reps/shared/result';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from './setup.tsx';

const body = vi.hoisted(() => ({ data: {} as Record<string, ReturnType<typeof vi.fn>> }));
vi.mock('../../apps/web/src/domains/body/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  bodyData: new Proxy({}, { get: (_t, name: string) => body.data[name] }),
}));

const measurement = (n: number, over: Partial<Measurement> = {}): Measurement => ({
  id: `aa000000-0000-4000-8000-${String(n).padStart(12, '0')}` as never,
  clientId: CLIENT.id,
  kind: 'waist',
  value: '80.5' as never,
  unit: 'cm',
  journalDate: '2026-12-01' as never,
  entryZone: 'Europe/Bucharest' as never,
  deletedAt: null,
  revision: 1,
  ...over,
});

/** A server that keeps what it was told. */
function fake(start: Measurement[]) {
  let rows = start;
  body.data = {
    listMeasurements: vi.fn(async () => ok(rows.filter((r) => r.deletedAt === null))),
    saveMeasurement: vi.fn(async ({ edit, input }: Parameters<BodyData['saveMeasurement']>[0]) => {
      const saved = measurement(rows.length + 1, {
        ...input,
        ...(edit ? { id: edit.entryId, revision: edit.baseRevision + 1 } : {}),
      });
      rows = [...rows.filter((r) => r.id !== saved.id), saved];
      return ok(saved);
    }),
    setMeasurementDeleted: vi.fn(async (input: Parameters<BodyData['setMeasurementDeleted']>[0]) => {
      rows = rows.map((r) =>
        r.id === input.entryId
          ? { ...r, revision: input.baseRevision + 1, deletedAt: input.deleted ? ('2026-12-08' as never) : null }
          : r,
      );
      return ok(rows.find((r) => r.id === input.entryId));
    }),
    deleteAll: vi.fn(),
    deleteAllCalorieTargets: vi.fn(),
    getProfile: vi.fn(),
    saveProfile: vi.fn(),
    deleteAllProfile: vi.fn(),
  } satisfies Record<keyof BodyData, unknown>;
  return body.data;
}

const row = (value: string) => tBody('body.measure.row', { value, date: '1 dec. 2026' });

beforeEach(() => fake([]));

describe.each(WIDTHS)('Task 357 at %i px', (width) => {
  const open = (theme: 'light' | 'dark' = 'light') =>
    renderApp({ route: '/cont/masuratori', account: CLIENT, width, theme });

  test('a measurement is added, edited, deleted and restored, with ro-RO values', async () => {
    const data = fake([]);
    const { user } = open();
    await screen.findByText(tBody('body.measure.empty'));
    await user.click(screen.getByRole('link', { name: tBody('body.measure.add') }));
    await user.click(await screen.findByRole('radio', { name: tBody('body.kind.waist') }));
    const value = () => screen.getByRole('textbox', { name: tBody('body.measure.value', { unit: 'cm' }) });
    await user.type(value(), '80,5');
    await user.click(screen.getByRole('button', { name: tBody('body.measure.save') }));
    await screen.findByRole('heading', { level: 2, name: tBody('body.kind.waist') });
    expect(data.saveMeasurement?.mock.calls[0]?.[0]).toMatchObject({ edit: null, input: { value: '80.5' } });

    await user.click(screen.getByRole('link', { name: /^Modifică: Talie, 80,5 cm/ }));
    await waitFor(() => expect((value() as HTMLInputElement).value).toBe('80,5'));
    await user.clear(value());
    await user.type(value(), '79');
    await user.click(screen.getByRole('button', { name: tBody('body.measure.save') }));
    await screen.findByRole('link', { name: /^Modifică: Talie, 79 cm/ });
    expect(data.saveMeasurement?.mock.calls[1]?.[0]).toMatchObject({ edit: { baseRevision: 1 } });

    await user.click(screen.getByRole('button', { name: /^Șterge: Talie, 79 cm/ }));
    await screen.findByText(tBody('body.measure.empty'));
    await user.click(screen.getByRole('button', { name: tBody('body.measure.undo') }));
    await screen.findByRole('button', { name: /^Șterge: Talie, 79 cm/ });
    expectHeadingOutline();
  });

  test('a kind shows 30 rows, then more on request', async () => {
    fake(Array.from({ length: 65 }, (_, i) => measurement(i + 1)));
    const { user } = open();
    const list = async () =>
      within(await screen.findByRole('region', { name: tBody('body.kind.waist') })).getAllByRole('listitem');
    const more = () =>
      screen.getByRole('button', {
        name: t('a11y.itemAction', { action: tBody('body.measure.more'), item: tBody('body.kind.waist') }),
      });
    expect(await list()).toHaveLength(30);
    expect(screen.getAllByText(row('80,5 cm'))).toHaveLength(30);
    await user.click(more());
    expect(await list()).toHaveLength(60);
    await user.click(more());
    expect(await list()).toHaveLength(65);
    expect(screen.queryByRole('button', { name: new RegExp(tBody('body.measure.more')) })).toBeNull();
  });

  test.each(['light', 'dark'] as const)('the list and the entry form pass the scan, %s theme', async (theme) => {
    fake([measurement(1)]);
    const { user } = open(theme);
    await screen.findByRole('heading', { level: 2, name: tBody('body.kind.waist') });
    expect(document.body).toBeAccessible();
    await user.click(screen.getByRole('link', { name: tBody('body.measure.add') }));
    await screen.findByRole('radio', { name: tBody('body.kind.waist') });
    expect(document.body).toBeAccessible();
  });
});
