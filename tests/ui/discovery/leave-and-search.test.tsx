// The inquiry and community-comment forms hold a reload and the in-app leave while text is typed; the trainer and
// catalogue searches come back with their last terms, and forgetting them (the session's end) empties both.
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { clearPendingStore } from '@reps/backend';
import { tCommunity } from '@reps/i18n/screens-s2';
import { t } from '@reps/i18n';
import { tS3 } from '@reps/i18n/screens-s3';
import type { CommunityData, DiscoveryData, InquiryData, SearchData } from '@reps/domain-discovery/data';
import { ok } from '@reps/shared/result';
import { CommunityPostScreen } from '../../../apps/web/src/domains/discovery/ui/CommunityPostScreen.tsx';
import { InquiriesScreen } from '../../../apps/web/src/domains/discovery/ui/InquiriesScreen.tsx';
import { InquiryForm } from '../../../apps/web/src/domains/discovery/ui/InquiryForm.tsx';
import { TrainerSearchScreen } from '../../../apps/web/src/domains/discovery/ui/TrainerSearchScreen.tsx';
import { CatalogSearch } from '../../../apps/web/src/domains/food/ui/CatalogSearch.tsx';
import {
  forgetSearches,
  LeaveGuardContext,
  ToastProvider,
  type LeaveGuard,
} from '../../../apps/web/src/ui-kit/index.ts';

const ME = '0b6a1e1c-6d1f-4b8e-9a51-3f3c1a2b4c5d' as never;
const OTHER = 'bb000000-0000-4000-8000-000000000002' as never;

beforeEach(() => clearPendingStore());
afterEach(() => forgetSearches());

const reloadAsked = () => !fireEvent(window, new Event('beforeunload', { cancelable: true }));

function guarded(ui: React.ReactElement) {
  const guards = new Set<LeaveGuard>();
  const registry = {
    register: (guard: LeaveGuard) => {
      guards.add(guard);
      return () => void guards.delete(guard);
    },
  };
  render(
    <LeaveGuardContext.Provider value={registry}>
      <ToastProvider routeKey="x">{ui}</ToastProvider>
    </LeaveGuardContext.Provider>,
  );
  return () => [...guards].some((g) => g.dirty());
}

async function holdsWhileTyped(held: () => boolean, box: HTMLElement) {
  const user = userEvent.setup();
  expect(held()).toBe(false);
  expect(reloadAsked()).toBe(false);
  await user.type(box, 'Bună');
  expect(held()).toBe(true);
  expect(reloadAsked()).toBe(true);
  await user.clear(box);
  expect(held()).toBe(false);
  expect(reloadAsked()).toBe(false);
}

describe('leave guard', () => {
  test('an unsent inquiry', async () => {
    const data = { listInquiries: async () => ok([]) } as unknown as InquiryData;
    const profiles = { getOwnProfile: async () => ok(null) } as unknown as DiscoveryData;
    const held = guarded(
      <InquiryForm data={data} profiles={profiles} accountId={ME} profileId={OTHER} inquiriesHref="/cereri" />,
    );
    await holdsWhileTyped(held, await screen.findByRole('textbox'));
  });

  test('an unsent comment on a community post', async () => {
    const post = {
      postId: OTHER,
      authorHandle: 'h1',
      authorName: 'Alex',
      title: 'Salut',
      body: 'Text',
      publishedAt: '2026-12-01T10:00:00.000Z',
    };
    const data = {
      getPost: async () => ok(post),
      listComments: async () => ok({ rows: [], next: null }),
      getViewer: async () => ok(null),
      listOwnPosts: async () => ok([]),
    } as unknown as CommunityData;
    const held = guarded(
      <CommunityPostScreen data={data} postId={OTHER} accountId={ME} editHref={() => '/e'} signInHref="/s" />,
    );
    await holdsWhileTyped(held, await screen.findByRole('textbox', { name: tCommunity('community.comments.label') }));
  });
});

describe('search terms across Back', () => {
  test('the trainer search returns with its terms and searches them again', async () => {
    const searchTrainers = vi.fn(async () => ok([]));
    const data = { searchTrainers } as unknown as SearchData;
    const screenOf = () => <TrainerSearchScreen data={data} profileHref={(id) => `/antrenor/${id}`} />;
    const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: tS3('discovery.search.area') });
    const user = userEvent.setup();
    const first = render(screenOf());
    await user.type(field(), 'Cluj');
    await user.click(screen.getByRole('button', { name: tS3('discovery.search.submit') }));
    first.unmount();
    searchTrainers.mockClear();
    const second = render(screenOf());
    expect(field().value).toBe('Cluj');
    await waitFor(() => expect(searchTrainers).toHaveBeenCalledWith({ format: '', area: 'Cluj' }));
    second.unmount();
    forgetSearches();
    render(screenOf());
    expect(field().value).toBe('');
  });

  test('the catalogue search does the same, under its memory key only', async () => {
    const searchCatalog = vi.fn(async () => ok([]));
    const screenOf = (memoryKey?: string) => (
      <CatalogSearch reads={{ searchCatalog }} onPick={() => undefined} {...(memoryKey ? { memoryKey } : {})} />
    );
    const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: t('food.catalog.search.label') });
    const user = userEvent.setup();
    const first = render(screenOf('catalog'));
    await user.type(field(), 'iaurt');
    await user.click(screen.getByRole('button', { name: t('food.catalog.search.submit') }));
    first.unmount();
    searchCatalog.mockClear();
    const second = render(screenOf('catalog'));
    expect(field().value).toBe('iaurt');
    await waitFor(() => expect(searchCatalog).toHaveBeenCalledWith('iaurt', false));
    second.unmount();
    const unkeyed = render(screenOf());
    expect(field().value).toBe('');
    unkeyed.unmount();
    forgetSearches();
    render(screenOf('catalog'));
    expect(field().value).toBe('');
  });
});

describe('empty sent inquiries (UI audit 2027-01-01)', () => {
  const data = { listInquiries: async () => ok([]) } as unknown as InquiryData;
  const screenWith = (searchHref: string | null) => (
    <ToastProvider routeKey="x">
      <InquiriesScreen
        data={data}
        accountId={ME}
        profileHref={(id) => `/profil/${id}`}
        connectionsHref="/conexiuni"
        pendingHref={null}
        searchHref={searchHref}
      />
    </ToastProvider>
  );

  test('leads to the trainer search once, under the sent list, when the build has one', async () => {
    render(screenWith('/cautare'));
    const link = await screen.findByRole('link', { name: t('account.trainerSearch') });
    expect(link.getAttribute('href')).toBe('/cautare');
    expect(link.closest('section')?.textContent).toContain(tS3('discovery.inquiry.sent'));
  });

  test('offers no link without a search', async () => {
    render(screenWith(null));
    await screen.findByText(tS3('discovery.inquiry.sentEmpty'));
    expect(screen.queryByRole('link')).toBeNull();
  });
});
