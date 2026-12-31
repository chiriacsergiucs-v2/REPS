// Audit 2026-12-31: a save that meets a newer version. The recipe composer repeats the action that met it (not another),
// hiding with unsaved text asks first; the plan and template lists are read again after a stale answer, and switching
// away from a typed form asks first.
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tCommunity } from '@reps/i18n/screens-s2';
import { tS4 } from '@reps/i18n/screens-s4';
import type { CoachingPlan, CoachingPlans } from '@reps/domain-coaching';
import type { CommunityData } from '@reps/domain-discovery/data';
import type { OwnPost } from '@reps/domain-discovery/model';
import type { FoodTemplate, FoodTemplates } from '@reps/domain-food';
import type { AccountId, Uuid } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { TrainerTemplatesScreen } from '../../apps/web/src/domains/food/ui/TrainerTemplatesScreen.tsx';
import { PlansScreen } from '../../apps/web/src/domains/coaching/ui/PlansScreen.tsx';
import { PostComposerScreen } from '../../apps/web/src/domains/discovery/ui/PostComposerScreen.tsx';
import { ToastProvider } from '../../apps/web/src/ui-kit/index.ts';

const ME = 'aaaaaaaa-0000-4000-8000-000000000001' as AccountId;
const POST = 'bb000000-0000-4000-8000-000000000001' as Uuid;
afterEach(cleanup);

const post = (revision: number, over: Partial<OwnPost> = {}): OwnPost =>
  ({
    postId: POST,
    status: 'published',
    revision,
    updatedAt: '2026-12-08T10:00:00.000Z',
    authorName: 'Ana',
    title: 'Supă',
    body: 'Fierbe.',
    ...over,
  }) as OwnPost;

/** Every command answers stale once; the newer version is revision 2. */
function community() {
  const sent: [string, number | null][] = [];
  let revision = 1;
  const answer = (name: string, baseRevision: number | null) => {
    sent.push([name, baseRevision]);
    if (sent.length > 1) return Promise.resolve(ok({ postId: POST }));
    revision = 2;
    return Promise.resolve(err({ kind: 'stale_revision' }));
  };
  const data = {
    listOwnPosts: async () => ok([post(revision)]),
    savePost: (input: { baseRevision: number | null }) => answer('save', input.baseRevision),
    hidePost: (input: { baseRevision: number }) => answer('hide', input.baseRevision),
    deletePost: (input: { baseRevision: number }) => answer('delete', input.baseRevision),
  } as unknown as CommunityData;
  return { data, sent };
}

function compose(data: CommunityData) {
  const done = vi.fn();
  render(
    <ToastProvider routeKey="retete">
      <PostComposerScreen data={data} accountId={ME} postId={POST} onDone={done} />
    </ToastProvider>,
  );
  return { done, user: userEvent.setup() };
}
const button = (name: string) => screen.findByRole('button', { name });

describe('the recipe composer over a newer version', () => {
  test('apply again after a hide hides again, from the newer revision, and sends no text', async () => {
    const { data, sent } = community();
    const { user, done } = compose(data);
    await user.click(await button(tCommunity('community.composer.hide')));
    await user.click(await button(t('conflict.reapply')));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(sent).toEqual([
      ['hide', 1],
      ['hide', 2],
    ]);
  });

  test('apply again after a delete deletes again', async () => {
    const { data, sent } = community();
    const { user, done } = compose(data);
    await user.click(await button(tCommunity('community.composer.delete')));
    await user.click(
      within(await screen.findByRole('alertdialog')).getByRole('button', {
        name: tCommunity('community.composer.delete'),
      }),
    );
    await user.click(await button(t('conflict.reapply')));
    await waitFor(() => expect(done).toHaveBeenCalled());
    expect(sent).toEqual([
      ['delete', 1],
      ['delete', 2],
    ]);
  });

  test('hiding with unsaved text asks first; cancel sends nothing', async () => {
    const { data, sent } = community();
    const { user } = compose(data);
    await user.type(await screen.findByDisplayValue('Supă'), ' de roșii');
    await user.click(await button(tCommunity('community.composer.hide')));
    const dialog = await screen.findByRole('alertdialog');
    expect(within(dialog).getByText(tCommunity('community.composer.hideTitle'))).toBeTruthy();
    await user.click(within(dialog).getByRole('button', { name: t('action.cancel') }));
    expect(sent).toEqual([]);
    expect(screen.getByDisplayValue('Supă de roșii')).toBeTruthy();
  });
});

const plan = (id: string, name: string): CoachingPlan => ({
  id: id as Uuid,
  name,
  revision: 1,
  version: 1,
  content: { exercises: [{ name: 'Genuflexiuni', sets: 3, reps: 8 }] },
});
const template = (id: string, name: string) =>
  ({
    id,
    name,
    revision: 1,
    basis: 'per_100_g',
    energyUnit: 'kcal',
    energyValue: '100',
  }) as unknown as FoodTemplate;

const screens = [
  {
    what: 'plans',
    editName: (name: string) => tS4('plans.editAccessible', { plan: name }),
    field: () => tS4('plans.name'),
    save: () => tS4('plans.save'),
    open() {
      const list = vi.fn(async () => ok([plan('p1', 'Prima'), plan('p2', 'A doua')]));
      const data = {
        listPlans: list,
        savePlan: async () => err({ kind: 'stale_revision' }),
      } as unknown as CoachingPlans;
      render(<PlansScreen data={data} accountId={ME} assignHref={() => '#'} />);
      return list;
    },
  },
  {
    what: 'food templates',
    editName: (name: string) => tS4('templates.editAccessible', { name }),
    field: () => t('food.personal.name'),
    save: () => tS4('templates.save'),
    open() {
      const list = vi.fn(async () => ok([template('t1', 'Prima'), template('t2', 'A doua')]));
      const data = {
        listOwnTemplates: list,
        listSends: async () => ok([]),
        saveTemplate: async () => err({ kind: 'stale_revision' }),
      } as unknown as FoodTemplates;
      render(<TrainerTemplatesScreen templates={data} accountId={ME} clients={[]} />);
      return list;
    },
  },
];

describe.each(screens)('the $what form', ({ editName, field, save, open }) => {
  const input = () => screen.getByRole('textbox', { name: field() }) as HTMLInputElement;

  test('another row asks before typed text is dropped; keep stays, discard switches', async () => {
    open();
    const user = userEvent.setup();
    await user.click(await button(editName('Prima')));
    await user.type(input(), ' nouă');
    await user.click(await button(editName('A doua')));
    const answer = async (name: string) =>
      user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name }));
    await answer(t('dialog.discard.keep'));
    expect(input().value).toBe('Prima nouă');
    await user.click(await button(editName('A doua')));
    await answer(t('dialog.discard.confirm'));
    await waitFor(() => expect(input().value).toBe('A doua'));
  });

  test('a stale save reads the list again and keeps the typed text, also on its own Edit', async () => {
    const list = open();
    const user = userEvent.setup();
    await user.click(await button(editName('Prima')));
    await user.type(input(), ' nouă');
    const before = list.mock.calls.length;
    await user.click(await button(save()));
    await waitFor(() => expect(list.mock.calls.length).toBe(before + 1));
    await user.click(await button(editName('Prima')));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(input().value).toBe('Prima nouă');
  });
});
