// Appearance section on SCR-002 and the data-mode / data-surface attributes (Task 694, ADR-031), SCR-061 Admin
// (UIAC-SCR061-01, UIAC-SCR061-02) and the SCR-002 admin row, at 390 and 1280 px with the in-memory identity fake
// extended with admin settings. Nothing is sent for a device choice; a non-admin never reaches SCR-061.
import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { href } from '../../../apps/web/src/app/router.tsx';
import type { AppSettingKey, AppSettings } from '../../../apps/web/src/domains/identity/index.ts';
import { CHOICE_KEY, DEFAULTS_KEY } from '../../../apps/web/src/platform/appearance/index.ts';
import { t } from '@reps/i18n';
import { err, ok } from '@reps/shared/result';
import type { Instant } from '@reps/shared/time';
import { fakeIdentity, type FakeIdentity } from '../fakes/identity.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from '../setup.tsx';
import '../modules/identity.ts';

const stored = { accountId: CLIENT.id, email: CLIENT.email, expiresAt: '2027-01-07T10:00:00.000Z' as Instant };
const root = document.documentElement;

afterEach(() => {
  vi.restoreAllMocks();
  delete root.dataset.mode;
  delete root.dataset.surface;
});

type AppDefaults = AppSettings['defaults'];
type Settings = AppSettings;
type SetCall = { key: AppSettingKey; value: string; baseRevision: number };
type AdminIdentity = FakeIdentity & { sets: SetCall[]; settings: Settings };

/** The identity fake with admin status and settings that behave as the database does: revisions, denied for others. */
function identity(options: { admin: boolean; defaults?: Partial<AppDefaults> }): AdminIdentity {
  const base = fakeIdentity({ stored });
  const settings: Settings = {
    defaults: { mode: 'system', surface: 'glass', glassAllowed: true, ...options.defaults },
    revisions: { default_mode: 1, default_surface: 1, glass_allowed: 1 },
  };
  const sets: SetCall[] = [];
  return Object.assign(base, {
    sets,
    settings,
    async isAdmin() {
      base.calls.push('isAdmin');
      return ok(options.admin);
    },
    async getAppSettings() {
      base.calls.push('getAppSettings');
      return ok({ defaults: { ...settings.defaults }, revisions: { ...settings.revisions } });
    },
    async setAppSetting(input: SetCall) {
      base.calls.push('setAppSetting');
      sets.push(input);
      if (!options.admin) return err({ kind: 'denied' as const });
      if (input.key === 'default_mode') settings.defaults.mode = input.value as AppDefaults['mode'];
      if (input.key === 'default_surface') settings.defaults.surface = input.value as AppDefaults['surface'];
      if (input.key === 'glass_allowed') settings.defaults.glassAllowed = input.value === 'true';
      settings.revisions[input.key] += 1;
      return ok({ key: input.key, value: input.value, revision: settings.revisions[input.key] });
    },
  });
}

const isOn = (name: string) =>
  screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true' ||
  (screen.getByRole('radio', { name }) as HTMLInputElement).checked;

describe.each(WIDTHS)('SCR-002 appearance at %i px', (width) => {
  test('choosing Întunecat and Solid sets data-mode and data-surface and keeps the choice on the device', async () => {
    const id = identity({ admin: false });
    const { user } = renderApp({ route: '/cont', width, account: CLIENT, data: { identity: id } });
    const section = (await screen.findByRole('heading', { level: 2, name: t('account.appearance.title') })).closest(
      'section',
    ) as HTMLElement;
    await user.click(within(section).getByRole('radio', { name: t('appearance.mode.dark') }));
    await user.click(within(section).getByRole('radio', { name: t('appearance.surface.solid') }));
    expect(root.dataset.mode).toBe('dark');
    expect(root.dataset.surface).toBe('solid');
    expect(JSON.parse(window.localStorage.getItem(CHOICE_KEY) ?? 'null')).toEqual({ mode: 'dark', surface: 'solid' });
    // Kept on this device only: nothing is sent.
    expect(id.sets).toHaveLength(0);
    expect(isOn(t('appearance.mode.dark'))).toBe(true);
    expectHeadingOutline();
  });

  test('the choice survives a reload', async () => {
    const first = renderApp({ route: '/cont', width, account: CLIENT, data: { identity: identity({ admin: false }) } });
    await first.user.click(await screen.findByRole('radio', { name: t('appearance.mode.dark') }));
    await first.user.click(screen.getByRole('radio', { name: t('appearance.surface.solid') }));
    const kept = window.localStorage.getItem(CHOICE_KEY);
    expect(kept).not.toBeNull();
    first.unmount();
    delete root.dataset.mode;
    delete root.dataset.surface;
    // renderApp starts every test on a fresh device; a reload keeps the device storage, so it is not cleared here.
    vi.spyOn(Storage.prototype, 'clear').mockImplementation(() => undefined);
    renderApp({ route: '/cont', width, account: CLIENT, data: { identity: identity({ admin: false }) } });
    await screen.findByRole('heading', { level: 2, name: t('account.appearance.title') });
    expect(window.localStorage.getItem(CHOICE_KEY)).toBe(kept);
    expect(root.dataset.mode).toBe('dark');
    expect(root.dataset.surface).toBe('solid');
    expect(isOn(t('appearance.mode.dark'))).toBe(true);
    expect(isOn(t('appearance.surface.solid'))).toBe(true);
  });

  test('with no choice the admin defaults show', async () => {
    const id = identity({ admin: false, defaults: { mode: 'light', surface: 'solid' } });
    renderApp({ route: '/cont', width, account: CLIENT, data: { identity: id } });
    await screen.findByRole('heading', { level: 2, name: t('account.appearance.title') });
    // The defaults are read after sign-in into the device cache; the section reads them as it renders.
    await vi.waitFor(() => expect(window.localStorage.getItem(DEFAULTS_KEY)).not.toBeNull());
    expect(window.localStorage.getItem(CHOICE_KEY)).toBeNull();
    expect(root.dataset.mode).toBe('light');
    expect(root.dataset.surface).toBe('solid');
  });

  test('with glass off glass is not offered and a note says so', async () => {
    const id = identity({ admin: false, defaults: { glassAllowed: false, surface: 'glass' } });
    const first = renderApp({ route: '/cont', width, account: CLIENT, data: { identity: id } });
    await vi.waitFor(() => expect(window.localStorage.getItem(DEFAULTS_KEY)).not.toBeNull());
    first.unmount();
    // The section reads the defaults cached on the device when it mounts: the next visit shows the note.
    vi.spyOn(Storage.prototype, 'clear').mockImplementation(() => undefined);
    renderApp({ route: '/cont', width, account: CLIENT, data: { identity: id } });
    expect(await screen.findByText(t('appearance.glassOff'))).toBeTruthy();
    expect(screen.getByRole('radio', { name: t('appearance.surface.outline') })).toBeTruthy();
    expect(screen.queryByRole('radio', { name: t('appearance.surface.glass') })).toBeNull();
    expect(screen.getByRole('radiogroup', { name: t('appearance.mode') })).toBeTruthy();
    expect(root.dataset.surface).toBe('solid');
  });
});

describe.each(WIDTHS)('SCR-061 Admin at %i px', (width) => {
  test('UIAC-SCR061-01 an admin sees three groups; one press sends one command and shows "Salvat."', async () => {
    const id = identity({ admin: true });
    const { user } = renderApp({ route: '/admin', width, account: CLIENT, data: { identity: id } });
    expect(await screen.findByRole('radiogroup', { name: t('admin.defaultMode') })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: t('admin.title') })).toBeTruthy();
    for (const legend of ['admin.defaultMode', 'admin.defaultSurface', 'admin.glassAllowed'] as const) {
      expect(screen.getByRole('radiogroup', { name: t(legend) })).toBeTruthy();
    }
    expect(screen.getAllByRole('radiogroup')).toHaveLength(3);
    expect(screen.queryByText(t('admin.saved'))).toBeNull();
    await user.click(
      within(screen.getByRole('radiogroup', { name: t('admin.defaultMode') })).getByRole('radio', {
        name: t('appearance.mode.dark'),
      }),
    );
    expect(await screen.findByText(t('admin.saved'))).toBeTruthy();
    expect(id.sets).toEqual([{ key: 'default_mode', value: 'dark', baseRevision: 1 }]);
    expectHeadingOutline();
  });

  test('UIAC-SCR061-01 each group sends its own key and the next press uses the new revision', async () => {
    const id = identity({ admin: true });
    const { user } = renderApp({ route: '/admin', width, account: CLIENT, data: { identity: id } });
    await screen.findByRole('radiogroup', { name: t('admin.defaultMode') });
    const group = (legend: Parameters<typeof t>[0]) => within(screen.getByRole('radiogroup', { name: t(legend) }));
    await user.click(group('admin.defaultSurface').getByRole('radio', { name: t('appearance.surface.solid') }));
    await user.click(group('admin.glassAllowed').getByRole('radio', { name: t('admin.no') }));
    await vi.waitFor(() => expect(id.sets).toHaveLength(2));
    expect(id.sets).toEqual([
      { key: 'default_surface', value: 'solid', baseRevision: 1 },
      { key: 'glass_allowed', value: 'false', baseRevision: 1 },
    ]);
    await user.click(group('admin.defaultSurface').getByRole('radio', { name: t('appearance.surface.glass') }));
    await vi.waitFor(() => expect(id.sets).toHaveLength(3));
    expect(id.sets[2]).toEqual({ key: 'default_surface', value: 'glass', baseRevision: 2 });
    expect(isOn(t('admin.no'))).toBe(true);
  });

  test('UIAC-SCR061-02 a non-admin sees SCR-003 and no setting is changed or shown', async () => {
    const id = identity({ admin: false });
    renderApp({ route: '/admin', width, account: CLIENT, data: { identity: id } });
    expect(await screen.findByRole('heading', { level: 1, name: t('notFound.title') })).toBeTruthy();
    expect(screen.queryByRole('heading', { name: t('admin.title') })).toBeNull();
    expect(screen.queryByRole('radiogroup', { name: t('admin.defaultMode') })).toBeNull();
    expect(id.calls).toContain('isAdmin');
    expect(id.calls).not.toContain('setAppSetting');
    // The only settings read is the shell's own defaults read after sign-in, not the admin screen's.
    expect(id.calls.filter((c) => c === 'getAppSettings')).toHaveLength(1);
  });

  test('a write with a lost answer says so and reads the settings again', async () => {
    const id = identity({ admin: true });
    id.setAppSetting = async () => err({ kind: 'unconfirmed' as const });
    const { user } = renderApp({ route: '/admin', width, account: CLIENT, data: { identity: id } });
    await screen.findByRole('radiogroup', { name: t('admin.defaultMode') });
    const reads = () => id.calls.filter((c) => c === 'getAppSettings').length;
    const before = reads();
    await user.click(screen.getByRole('radio', { name: t('appearance.mode.light') }));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    await vi.waitFor(() => expect(reads()).toBeGreaterThan(before));
  });

  test('an admin write the database refuses shows the denied message', async () => {
    const id = identity({ admin: true });
    id.setAppSetting = async () => err({ kind: 'denied' as const });
    const { user } = renderApp({ route: '/admin', width, account: CLIENT, data: { identity: id } });
    await user.click(await screen.findByRole('radio', { name: t('appearance.mode.light') }));
    expect(await screen.findByText(t('admin.denied'))).toBeTruthy();
  });
});

describe.each(WIDTHS)('SCR-002 admin row at %i px', (width) => {
  test('the row "Administrare" shows only for an admin and opens SCR-061', async () => {
    const admin = renderApp({ route: '/cont', width, account: CLIENT, data: { identity: identity({ admin: true }) } });
    const link = await screen.findByRole('link', { name: t('account.admin') });
    expect(link.getAttribute('href')).toBe(href('/admin'));
    // The design generator is a developer tool: its row is an admin's too.
    expect(screen.getByRole('link', { name: t('account.design') }).getAttribute('href')).toBe(href('/design/'));
    await admin.user.click(link);
    expect(await screen.findByRole('heading', { level: 1, name: t('admin.title') })).toBeTruthy();
  });

  test('no row for a non-admin', async () => {
    const id = identity({ admin: false });
    renderApp({ route: '/cont', width, account: CLIENT, data: { identity: id } });
    await screen.findByRole('link', { name: t('account.import') });
    await vi.waitFor(() => expect(id.calls).toContain('isAdmin'));
    expect(screen.queryByRole('link', { name: t('account.admin') })).toBeNull();
    expect(screen.queryByRole('link', { name: t('account.design') })).toBeNull();
  });
});
