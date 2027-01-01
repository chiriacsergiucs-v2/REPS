// The trainer profile editor and the published profile (Task 499, F-076), found by role and visible text. The discovery
// adapter is faked; the SQL is proved by supabase/tests/discovery_trainer_profiles.sql.
import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tDiscovery } from '@reps/i18n/discovery';
import type { DiscoveryData } from '@reps/domain-discovery/data';
import type { TrainerProfile } from '@reps/domain-discovery/model';
import { err, ok } from '@reps/shared/result';
import { ENABLED_FEATURES } from '../../apps/web/src/app/features.ts';
import { recallSearch, rememberSearch } from '../../apps/web/src/ui-kit/index.ts';
import { CLIENT, expectHeadingOutline, renderApp, WIDTHS } from './setup.tsx';
import './modules/discovery.ts';
import './modules/identity.ts';

const P = 'bb000000-0000-4000-8000-000000000002';
const EDITOR = '/cont/profil-antrenor';
const PROFILE = `/antrenor/${P}`;

const discovery = vi.hoisted(() => ({ data: {} as Record<string, ReturnType<typeof vi.fn>> }));
vi.mock('../../apps/web/src/domains/discovery/index.ts', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  discoveryData: new Proxy({}, { get: (_t, name: string) => discovery.data[name] }),
}));

const profile = (over: Partial<TrainerProfile> = {}): TrainerProfile => ({
  profileId: P as never,
  name: '',
  description: 'Antrenez începători.',
  services: 'Antrenament individual',
  conditions: '',
  availability: 'Luni și miercuri',
  published: false,
  revision: 1,
  updatedAt: '2026-12-08T09:00:00.000Z' as never,
  ...over,
});

/** A fake server: a save answers what was sent, one revision later. */
function fake(own: TrainerProfile | null) {
  discovery.data = {
    getOwnProfile: vi.fn(async () => ok(own)),
    getPublishedProfile: vi.fn(async () => (own?.published ? ok(own) : err({ kind: 'not_found' }))),
    publishProfile: vi.fn(async (input: Parameters<DiscoveryData['publishProfile']>[0]) =>
      ok(profile({ ...input.text, published: input.published, revision: (input.baseRevision ?? 0) + 1 })),
    ),
  } satisfies Record<keyof DiscoveryData, unknown>;
  return discovery.data.publishProfile as ReturnType<typeof vi.fn>;
}
const button = (key: Parameters<typeof tDiscovery>[0]) =>
  screen.findByRole('button', { name: tDiscovery(key as 'discovery.profile.publish') });
const field = (key: string) =>
  screen.findByRole('textbox', { name: tDiscovery(key as 'discovery.profile.name') }) as Promise<HTMLTextAreaElement>;
const sent = (publish: ReturnType<typeof vi.fn>, call = 0) => publish.mock.calls[call]?.[0];

beforeEach(() => {
  fake(null);
});

test('F-076 is switched on', () => expect(ENABLED_FEATURES).toContain('F-076'));

describe.each(WIDTHS)('Task 499 at %i px', (width) => {
  const open = (route: string) => renderApp({ route, account: CLIENT, width });

  test('the editor opens from the account and says who will see the text', async () => {
    const { user } = open('/cont');
    await user.click(await screen.findByRole('link', { name: t('account.trainerProfile') }));
    expect(
      await screen.findByRole('heading', { level: 1, name: tDiscovery('discovery.profile.editorTitle') }),
    ).toBeTruthy();
    expect(await screen.findByText(tDiscovery('discovery.profile.audience'))).toBeTruthy();
    expect(screen.getByText(tDiscovery('discovery.profile.statusDraft'))).toBeTruthy();
    expect((await field('discovery.profile.name')).value).toBe('');
    expectHeadingOutline();
  });

  test('a first profile is published and its link is shown', async () => {
    const publish = fake(null);
    const { user } = open(EDITOR);
    await user.type(await field('discovery.profile.name'), 'Alex');
    await user.type(await field('discovery.profile.description'), ' Antrenez. ');
    await user.click(await button('discovery.profile.publish'));
    const link = (await field('discovery.profile.link')).value;
    expect(link).toMatch(new RegExp(`^https?://.*${PROFILE}$`));
    expect(sent(publish)).toEqual({
      text: { name: 'Alex', description: 'Antrenez.', services: '', conditions: '', availability: '' },
      published: true,
      baseRevision: null,
    });
    expect(screen.getByText(tDiscovery('discovery.profile.statusPublished'))).toBeTruthy();
    expect(screen.getByRole('link', { name: tDiscovery('discovery.profile.view') }).getAttribute('href')).toContain(
      PROFILE,
    );
  });

  test('another signed-in person reads the published fields only', async () => {
    fake(profile({ published: true, name: 'Alex T' }));
    open(PROFILE);
    expect(await screen.findByRole('heading', { level: 1, name: 'Alex T' })).toBeTruthy();
    expect(screen.getByText('Antrenez începători.')).toBeTruthy();
    expect(screen.getByText('Luni și miercuri')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: tDiscovery('discovery.profile.conditions') })).toBeNull();
    expect(screen.getByText(tDiscovery('discovery.profile.unverified'))).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
    expectHeadingOutline();
  });

  test('a profile without a name has a general title; a withdrawn one says it is not there', async () => {
    fake(profile({ published: true }));
    const { unmount } = open(PROFILE);
    expect(await screen.findByText('Antrenez începători.')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: tDiscovery('discovery.profile.title') })).toBeTruthy();
    unmount();
    fake(profile());
    open(PROFILE);
    expect(await screen.findByText(tDiscovery('discovery.profile.notFound'))).toBeTruthy();
    expect(screen.queryByText('Antrenez începători.')).toBeNull();
  });
});

describe('the editor', () => {
  const open = () => renderApp({ route: EDITOR, account: CLIENT });

  test('publishing without a description is refused at the field; a draft is not', async () => {
    const publish = fake(null);
    const { user } = open();
    await user.click(await button('discovery.profile.publish'));
    expect(await screen.findByText(tDiscovery('discovery.profile.descriptionRequired'))).toBeTruthy();
    expect(document.activeElement).toBe(await field('discovery.profile.description'));
    expect(publish).not.toHaveBeenCalled();
    await user.click(await button('discovery.profile.saveDraft'));
    await waitFor(() => expect(publish).toHaveBeenCalledTimes(1));
    expect(sent(publish)).toMatchObject({ published: false, baseRevision: null });
  });

  test('a text over the limit is refused with the limit, not cut', async () => {
    const publish = fake(profile({ name: 'a'.repeat(101) }));
    const { user } = open();
    await user.click(await button('discovery.profile.saveDraft'));
    expect(await screen.findByText(tDiscovery('discovery.profile.tooLong', { max: '100' }))).toBeTruthy();
    expect(publish).not.toHaveBeenCalled();
  });

  test('withdrawing asks first, sends the saved text and keeps the unsaved one in the form', async () => {
    const publish = fake(profile({ published: true, revision: 4 }));
    const { user } = open();
    await user.type(await field('discovery.profile.services'), ' plus');
    await user.click(await button('discovery.profile.unpublish'));
    const dialog = await screen.findByRole('alertdialog', { name: tDiscovery('discovery.profile.unpublishConfirm') });
    expect(publish).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: tDiscovery('discovery.profile.unpublish') }));
    expect(await screen.findByText(tDiscovery('discovery.profile.statusDraft'))).toBeTruthy();
    expect(sent(publish)).toMatchObject({
      text: { services: 'Antrenament individual' },
      published: false,
      baseRevision: 4,
    });
    expect((await field('discovery.profile.services')).value).toBe('Antrenament individual plus');
    expect(screen.queryByRole('textbox', { name: tDiscovery('discovery.profile.link') })).toBeNull();
  });

  const newer = profile({ description: 'Text nou', published: true, revision: 7 });
  const stale = err({ kind: 'stale_revision', currentRevision: 7, current: newer });

  test('a save over a newer version keeps my text and saves it only when I choose so', async () => {
    const publish = fake(profile({ published: true }));
    publish.mockResolvedValueOnce(stale);
    const { user } = open();
    await user.type(await field('discovery.profile.description'), ' Al meu');
    await user.click(await button('discovery.profile.saveChanges'));
    expect(await screen.findByText('Text nou')).toBeTruthy();
    expect((await field('discovery.profile.description')).value).toBe('Antrenez începători. Al meu');
    await user.click(screen.getByRole('button', { name: t('conflict.reapply') }));
    await waitFor(() => expect(publish).toHaveBeenCalledTimes(2));
    expect(sent(publish, 1)).toMatchObject({
      text: { description: 'Antrenez începători. Al meu' },
      published: true,
      baseRevision: 7,
    });
  });

  test('dropping my change shows the newer version', async () => {
    const publish = fake(profile({ published: true }));
    publish.mockResolvedValueOnce(stale);
    const { user } = open();
    await user.type(await field('discovery.profile.description'), ' Al meu');
    await user.click(await button('discovery.profile.saveChanges'));
    await user.click(await screen.findByRole('button', { name: t('conflict.drop') }));
    expect((await field('discovery.profile.description')).value).toBe('Text nou');
    expect(publish).toHaveBeenCalledTimes(1);
  });

  test('withdrawing a version changed elsewhere shows the new one and asks again', async () => {
    const publish = fake(profile({ published: true }));
    publish.mockResolvedValueOnce(stale);
    const { user } = open();
    await user.click(await button('discovery.profile.unpublish'));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: tDiscovery('discovery.profile.unpublish') }));
    expect(await screen.findByText(tDiscovery('discovery.profile.changedElsewhere'))).toBeTruthy();
    expect((await field('discovery.profile.description')).value).toBe('Text nou');
    expect(screen.getByText(tDiscovery('discovery.profile.statusPublished'))).toBeTruthy();
  });

  test('a draft save over a version published elsewhere keeps my text and publishes nothing by itself', async () => {
    const publish = fake(profile({ published: false }));
    publish.mockResolvedValueOnce(stale);
    const { user } = open();
    await user.type(await field('discovery.profile.description'), ' Al meu');
    await user.click(await button('discovery.profile.saveDraft'));
    expect(await screen.findByText(tDiscovery('discovery.profile.changedKept'))).toBeTruthy();
    expect((await field('discovery.profile.description')).value).toBe('Antrenez începători. Al meu');
    expect(screen.queryByRole('button', { name: t('conflict.reapply') })).toBeNull();
    expect(screen.getByRole('heading', { name: tDiscovery('discovery.profile.savedNow') })).toBeTruthy();
    expect(screen.getByText('Text nou')).toBeTruthy();
    expect(publish).toHaveBeenCalledTimes(1);
  });

  test('a withdrawal over a newer version never sends my unsaved text', async () => {
    const publish = fake(profile({ published: true }));
    publish.mockResolvedValueOnce(stale);
    const { user } = open();
    await user.type(await field('discovery.profile.description'), ' Al meu');
    await user.click(await button('discovery.profile.unpublish'));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: tDiscovery('discovery.profile.unpublish') }));
    expect(await screen.findByText(tDiscovery('discovery.profile.changedKept'))).toBeTruthy();
    expect((await field('discovery.profile.description')).value).toBe('Antrenez începători. Al meu');
    expect(publish).toHaveBeenCalledTimes(1);
  });

  test('an unanswered publish is resent under the same operation id', async () => {
    const publish = fake(profile());
    publish.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    const { user } = open();
    await user.click(await button('discovery.profile.publish'));
    expect(await screen.findByText(t('state.unconfirmed'))).toBeTruthy();
    await user.click(await button('discovery.profile.publish'));
    await waitFor(() => expect(publish).toHaveBeenCalledTimes(2));
    expect(publish.mock.calls[1]?.[1].operationId).toBe(publish.mock.calls[0]?.[1].operationId);
  });

  test('a profile that could not be read offers a retry and no form', async () => {
    fake(null);
    discovery.data.getOwnProfile?.mockResolvedValueOnce(err({ kind: 'unconfirmed' }));
    const { user } = open();
    const retry = await screen.findByRole('button', { name: t('action.retry') });
    expect(screen.queryByRole('textbox')).toBeNull();
    await user.click(retry);
    expect(await field('discovery.profile.description')).toBeTruthy();
  });
});

describe('signed out', () => {
  test.each([EDITOR, PROFILE])('%s leads to sign-in and reads nothing', async (route) => {
    fake(profile({ published: true }));
    renderApp({ route, account: null });
    await waitFor(() => expect(window.location.pathname).toMatch(/\/autentificare$/));
    expect(new URLSearchParams(window.location.search).get('next')).toBe(route);
    expect(discovery.data.getOwnProfile).not.toHaveBeenCalled();
    expect(discovery.data.getPublishedProfile).not.toHaveBeenCalled();
  });
});

test('signing out forgets the remembered search terms', async () => {
  rememberSearch('trainers', { format: '', area: 'Cluj' });
  const { user } = renderApp({ route: '/cont', account: CLIENT });
  await user.click(await screen.findByRole('button', { name: t('account.signOut') }));
  await waitFor(() => expect(recallSearch('trainers')).toBeUndefined());
});
