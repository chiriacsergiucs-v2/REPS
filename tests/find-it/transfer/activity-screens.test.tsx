// Rows 88 and 89 (Tasks 276, 277, F-126; T-191, T-194..T-196, T-198, T-201): the activity import (pick, preview with
// duplicates, confirm, repeat) and the imported list with its preferred source, with an in-memory ActivityData and a
// stand-in FIT decoder. The screens take both as props, so they are rendered directly.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import type { AccountId, Uuid } from '@reps/shared/ids';
import type { Instant } from '@reps/shared/time';
import type { ActivityData, FitDecoded } from '@reps/domain-transfer';
import type { FitActivity, StoredActivity } from '@reps/domain-transfer/model';
import { ActivityFileScreen } from '../../../apps/web/src/domains/transfer/ui/ActivityFileScreen.tsx';
import { ActivitySourceScreen } from '../../../apps/web/src/domains/transfer/ui/ActivitySourceScreen.tsx';
import type { ActivityContext } from '../../../apps/web/src/domains/transfer/ui/activity-context.ts';
import { axeViolations, expectHeadingOutline } from '../setup.tsx';
import '../modules/transfer.ts';

afterEach(async () => {
  expect(await axeViolations()).toEqual([]);
  vi.unstubAllGlobals();
});

const stored = (source: string, startedAt: string, sourceRef: string): StoredActivity => ({
  id: sourceRef as Uuid,
  source,
  sourceRef,
  startedAt: startedAt as Instant,
  durationSeconds: 90,
  distanceM: null,
  energyKcal: null,
});

/** An ActivityData as the server behaves: rows by source reference, a repeated operation id answers once. */
function fakeActivities(initial: StoredActivity[] = []) {
  const rows = [...initial];
  const fake = {
    rows,
    imports: [] as { operationId: string; refs: string[] }[],
    preferred: null as string | null,
    data: {
      listActivities: async () => ok([...rows]),
      importActivities: async (records: ReadonlyArray<FitActivity>, opts: { operationId: string }) => {
        fake.imports.push({ operationId: opts.operationId, refs: records.map((r) => r.sourceRef) });
        for (const r of records) rows.push({ ...r, id: r.sourceRef as Uuid } as StoredActivity);
        return ok({ importedCount: records.length, duplicateCount: 0 });
      },
      listPreferences: async () => ok(fake.preferred ? [{ activityKind: 'all', preferredSource: fake.preferred }] : []),
      setPreference: async (pref: { activityKind: string; preferredSource: string }) => {
        fake.preferred = pref.preferredSource;
        return ok(pref);
      },
    } as unknown as ActivityData,
  };
  return fake;
}

/** Two sessions, a day apart, from the named maker. */
const DECODED = {
  file_ids: [{ manufacturer: 'garmin' }],
  sessions: [
    { start_time: new Date('2026-12-01T08:00:00Z'), total_timer_time: 600 },
    { start_time: new Date('2026-12-02T08:00:00Z'), total_timer_time: 900 },
  ],
} as unknown as FitDecoded;

function context(data: ActivityData, over: Partial<ActivityContext> = {}): ActivityContext {
  return {
    data,
    decodeFit: async () => ok(DECODED),
    accountId: 'a' as AccountId,
    online: true,
    nav: {
      importFile: '/cont/activitati/import',
      list: '/cont/activitati',
      account: '/cont',
      href: (p) => p,
      go: () => undefined,
    },
    ...over,
  };
}

const pick = async (user: ReturnType<typeof userEvent.setup>) =>
  user.upload(screen.getByLabelText(t('activitySource.import.chooseFile')), new File(['x'], 'a.fit'));
const confirm = () => screen.getByRole('button', { name: t('activitySource.import.confirm') });

describe('activity import', () => {
  test('pick, preview, confirm; the same file again marks every record and sends nothing', async () => {
    const fake = fakeActivities();
    const user = userEvent.setup();
    render(<ActivityFileScreen ctx={context(fake.data)} />);
    await pick(user);
    expect(await screen.findByText(t('activitySource.preview.newCount', { n: '2' }))).toBeTruthy();
    expectHeadingOutline();
    await user.click(confirm());
    expect(await screen.findByText(t('activitySource.result.imported', { n: '2' }))).toBeTruthy();
    // Each step that removes the pressed button moves the focus on: result heading, then the file input.
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: t('activitySource.result.title') }));
    expect(fake.imports).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: t('activitySource.import.another') }));
    expect(document.activeElement).toBe(screen.getByLabelText(t('activitySource.import.chooseFile')));
    await pick(user);
    expect(await screen.findByText(t('activitySource.preview.duplicateCount', { n: '2' }))).toBeTruthy();
    expect(screen.getAllByText(t('activitySource.status.duplicate'))).toHaveLength(2);
    expect(confirm().getAttribute('aria-disabled')).toBe('true');
    await user.click(confirm());
    expect(fake.imports).toHaveLength(1);
    expect(fake.rows).toHaveLength(2);
  });

  test('a partly held file sends only the new record', async () => {
    const first = fakeActivities();
    const user = userEvent.setup();
    const view = render(<ActivityFileScreen ctx={context(first.data)} />);
    await pick(user);
    await user.click(await screen.findByRole('button', { name: t('activitySource.import.confirm') }));
    await waitFor(() => expect(first.imports).toHaveLength(1));
    view.unmount();
    const fake = fakeActivities([first.rows[0] as StoredActivity]);
    render(<ActivityFileScreen ctx={context(fake.data)} />);
    await pick(user);
    expect(await screen.findByText(t('activitySource.status.new'))).toBeTruthy();
    expect(screen.getByText(t('activitySource.status.duplicate'))).toBeTruthy();
    await user.click(confirm());
    await waitFor(() => expect(fake.imports.map((i) => i.refs.length)).toEqual([1]));
  });

  test('an unconfirmed import retries with the same operation id and records', async () => {
    const fake = fakeActivities();
    const send = fake.data.importActivities;
    let failing = true;
    const ids: string[] = [];
    fake.data.importActivities = async (records, opts) => {
      ids.push(opts.operationId);
      if (failing) return err({ kind: 'unconfirmed' });
      return send(records, opts);
    };
    const user = userEvent.setup();
    render(<ActivityFileScreen ctx={context(fake.data)} />);
    await pick(user);
    await user.click(await screen.findByRole('button', { name: t('activitySource.import.confirm') }));
    expect(await screen.findByText(t('activitySource.import.unconfirmed'))).toBeTruthy();
    failing = false;
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(t('activitySource.result.imported', { n: '2' }))).toBeTruthy();
    expect(ids).toHaveLength(2);
    expect(ids[1]).toBe(ids[0]);
  });

  test.each([
    [{ kind: 'consent_required' as const }, 'consent.required'],
    [{ kind: 'denied' as const }, 'activitySource.import.rejected'],
  ] as const)('a refusal %o returns to the preview with its message', async (error, key) => {
    const fake = fakeActivities();
    fake.data.importActivities = async () => err(error as never);
    const user = userEvent.setup();
    render(<ActivityFileScreen ctx={context(fake.data)} />);
    await pick(user);
    await user.click(await screen.findByRole('button', { name: t('activitySource.import.confirm') }));
    expect((await screen.findByRole('alert')).textContent).toBe(t(key));
    expect(confirm()).toBeTruthy();
  });

  test.each([
    ['unreadable bytes', async () => err({ kind: 'fit_unreadable' as const }), t('activitySource.import.unreadable')],
    ['no session', async () => ok({ sessions: [] } as unknown as FitDecoded), t('activitySource.import.noActivity')],
    [
      'a session without a start',
      async () => ok({ sessions: [{}] } as unknown as FitDecoded),
      t('activitySource.import.invalidValue', { field: t('activitySource.field.startedAt') }),
    ],
    [
      'a decoder that throws',
      async () => {
        throw new Error('read');
      },
      t('activitySource.import.unreadable'),
    ],
  ])('%s shows its message and no preview', async (_name, decodeFit, message) => {
    const user = userEvent.setup();
    render(<ActivityFileScreen ctx={context(fakeActivities().data, { decodeFit })} />);
    await pick(user);
    expect((await screen.findByRole('alert')).textContent).toBe(message);
    expect(screen.queryByRole('table')).toBeNull();
  });

  test('when the held list cannot be read nothing is shown as new; offline blocks the confirm', async () => {
    const fake = fakeActivities();
    const list = fake.data.listActivities;
    fake.data.listActivities = async () => err({ kind: 'offline' });
    const user = userEvent.setup();
    const view = render(<ActivityFileScreen ctx={context(fake.data)} />);
    await pick(user);
    expect((await screen.findByRole('alert')).textContent).toBe(t('activitySource.import.loadFailed'));
    expect(screen.queryByRole('table')).toBeNull();
    view.unmount();
    fake.data.listActivities = list;
    render(<ActivityFileScreen ctx={context(fake.data, { online: false })} />);
    await pick(user);
    await screen.findByRole('table');
    expect(confirm().getAttribute('aria-disabled')).toBe('true');
    await user.click(confirm());
    expect(fake.imports).toHaveLength(0);
  });
});

describe('imported activities and the preferred source', () => {
  const rows = () => [
    stored('garmin', '2026-12-01T08:00:00Z', 'a'),
    stored('polar_electro', '2026-12-03T08:00:00Z', 'b'),
    stored('garmin', '2026-12-05T08:00:00Z', 'c'),
  ];
  const sources = () =>
    within(screen.getByRole('table'))
      .getAllByRole('row')
      .slice(1)
      .map((r) => within(r).getAllByRole('cell')[1]?.textContent);

  test('choosing a source reorders the list and the choice is kept after a reload', async () => {
    const fake = fakeActivities(rows());
    const user = userEvent.setup();
    const view = render(<ActivitySourceScreen ctx={context(fake.data)} />);
    await screen.findByRole('table');
    expect(sources()).toEqual(['Garmin', 'Polar', 'Garmin']);
    await user.click(screen.getByRole('radio', { name: 'Polar' }));
    expect(await screen.findByText(t('activitySource.source.saved'))).toBeTruthy();
    expect(sources()).toEqual(['Polar', 'Garmin', 'Garmin']);
    view.unmount();
    render(<ActivitySourceScreen ctx={context(fake.data)} />);
    await screen.findByRole('table');
    expect(sources()).toEqual(['Polar', 'Garmin', 'Garmin']);
    expect(screen.getByRole<HTMLInputElement>('radio', { name: 'Polar' }).checked).toBe(true);
    expectHeadingOutline();
  });

  test('a refused save keeps the order and says so; offline sends nothing', async () => {
    const fake = fakeActivities(rows());
    const set = vi.fn(async () => err({ kind: 'unconfirmed' as const }));
    fake.data.setPreference = set;
    const user = userEvent.setup();
    const view = render(<ActivitySourceScreen ctx={context(fake.data)} />);
    await user.click(await screen.findByRole('radio', { name: 'Polar' }));
    expect((await screen.findByRole('alert')).textContent).toBe(t('activitySource.source.failed'));
    expect(sources()).toEqual(['Garmin', 'Polar', 'Garmin']);
    view.unmount();
    render(<ActivitySourceScreen ctx={context(fake.data, { online: false })} />);
    await user.click(await screen.findByRole('radio', { name: 'Polar' }));
    expect(screen.getByText(t('activitySource.source.needsOnline'))).toBeTruthy();
    expect(set).toHaveBeenCalledTimes(1);
  });

  test('a second source choice is ignored while saving, and the radio keeps the focus', async () => {
    const fake = fakeActivities(rows());
    let finish = (): void => undefined;
    const set = vi.fn(
      (pref: { activityKind: string; preferredSource: string }) =>
        new Promise<ReturnType<typeof ok<typeof pref>>>((resolve) => {
          finish = () => resolve(ok(pref));
        }),
    );
    fake.data.setPreference = set;
    const user = userEvent.setup();
    render(<ActivitySourceScreen ctx={context(fake.data)} />);
    const polar = await screen.findByRole('radio', { name: 'Polar' });
    await user.click(polar);
    expect(document.activeElement).toBe(polar);
    const garmin = screen.getByRole<HTMLInputElement>('radio', { name: 'Garmin' });
    expect(garmin.matches(':disabled')).toBe(false);
    await user.click(garmin);
    expect(set).toHaveBeenCalledTimes(1);
    finish();
    expect(await screen.findByText(t('activitySource.source.saved'))).toBeTruthy();
    // Ready again: the next choice is sent.
    await user.click(screen.getByRole('radio', { name: 'Garmin' }));
    await user.click(screen.getByRole('radio', { name: 'Polar' }));
    expect(set.mock.calls.length).toBeGreaterThan(1);
  });

  test('an empty list offers the import; a failed read says so', async () => {
    const view = render(<ActivitySourceScreen ctx={context(fakeActivities().data)} />);
    expect(await screen.findByText(t('activitySource.list.empty'))).toBeTruthy();
    expect(screen.getByRole('link', { name: t('activitySource.list.import') }).getAttribute('href')).toBe(
      '/cont/activitati/import',
    );
    view.unmount();
    const fake = fakeActivities();
    fake.data.listPreferences = async () => err({ kind: 'offline' });
    render(<ActivitySourceScreen ctx={context(fake.data)} />);
    expect((await screen.findByRole('alert')).textContent).toBe(t('activitySource.list.loadFailed'));
  });
});

describe('T-201 the activity routes (RT-47, RT-48)', () => {
  test.each([
    [false, ['RT-47', 'RT-48']],
    [true, []],
  ])('with F-126 off=%s the activity routes are %j', async (off, expected) => {
    vi.resetModules();
    if (off) vi.stubGlobal('__FEATURE_F_126__', false);
    const { ROUTES } = await import('../../../apps/web/src/app/routes.ts');
    expect(ROUTES.filter((r) => r.pattern.startsWith('/cont/activitati')).map((r) => r.id)).toEqual(expected);
    vi.resetModules();
  });
});

describe('activity import, the imported list cannot be read', () => {
  test('choosing the same file again tries again', async () => {
    const fake = fakeActivities();
    let fail = true;
    const read = fake.data.listActivities;
    fake.data.listActivities = async () => {
      if (!fail) return read();
      fail = false;
      return err({ kind: 'offline' as const }) as unknown as Awaited<ReturnType<typeof read>>;
    };
    const user = userEvent.setup();
    render(<ActivityFileScreen ctx={context(fake.data)} />);
    const input = () => screen.getByLabelText(t('activitySource.import.chooseFile'));
    const first = input();
    await pick(user);
    expect(await screen.findByText(t('activitySource.import.loadFailed'))).toBeTruthy();
    // A browser fires no change for the same file on the same input: the input must be a new one.
    expect(input()).not.toBe(first);
    await pick(user);
    expect(await screen.findByRole('button', { name: t('activitySource.import.confirm') })).toBeTruthy();
  });
});
