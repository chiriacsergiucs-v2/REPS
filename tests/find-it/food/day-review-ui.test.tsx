// Task 234 (F-039): the client's reviewed checkbox and the trainer's read-only mark.
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { tDayReview } from '@reps/i18n/day-review';
import { err, ok } from '@reps/shared/result';
import { ClientDayReviewMark, DayReviewToggle } from '../../../apps/web/src/domains/food/ui/DayReview.tsx';

afterEach(cleanup);

const account = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' as never;
const date = '2026-12-28' as never;
const mark = { id: 'r', clientId: account, journalDate: date, createdAt: '2026-12-28T10:00:00.000Z' } as never;
const label = () => tDayReview('food.dayReview.label');

function toggle(set: ReturnType<typeof vi.fn>, current: { value: unknown }) {
  const reviews = {
    getDayReview: vi.fn(async () => ok(current.value as never)),
    setDayReviewed: set as never,
    clearDayReview: vi.fn(async () => ((current.value = null), ok(null))) as never,
  };
  render(<DayReviewToggle reviews={reviews} accountId={account} date={date} online reloadKey={0} />);
  return reviews;
}

describe('day review', () => {
  test('a mark shows after the server confirms it, and unmarking clears it', async () => {
    const current = { value: null as unknown };
    const reviews = toggle(
      vi.fn(async () => ((current.value = mark), ok(mark))),
      current,
    );
    const box = (await screen.findByRole('checkbox', { name: label() })) as HTMLInputElement;
    expect(box.checked).toBe(false);
    await userEvent.click(box);
    await waitFor(() => expect(box.checked).toBe(true));
    expect(screen.getByRole('status').textContent).toBe(tDayReview('food.dayReview.saved'));
    await userEvent.click(box);
    await waitFor(() => expect(box.checked).toBe(false));
    expect(reviews.clearDayReview).toHaveBeenCalledTimes(1);
  });

  test('a refused save keeps the box and says why', async () => {
    toggle(
      vi.fn(async () => err({ kind: 'unconfirmed' })),
      { value: null },
    );
    const box = (await screen.findByRole('checkbox', { name: label() })) as HTMLInputElement;
    await userEvent.click(box);
    expect((await screen.findByRole('alert')).textContent).not.toBe('');
    expect(box.checked).toBe(false);
  });

  test('the trainer sees the mark only when the read answers one', async () => {
    const reviews = { getClientDayReview: vi.fn(async () => ok(null as never)) };
    const view = render(<ClientDayReviewMark reviews={reviews} clientId={account} date={date} />);
    await waitFor(() => expect(reviews.getClientDayReview).toHaveBeenCalled());
    expect(screen.queryByText(tDayReview('food.dayReview.client'))).toBeNull();
    view.unmount();
    render(
      <ClientDayReviewMark reviews={{ getClientDayReview: async () => ok(mark) }} clientId={account} date={date} />,
    );
    expect(await screen.findByText(tDayReview('food.dayReview.client'))).toBeTruthy();
  });
});
