// Task 335 (F-135): the catalog problem report in the scan fallback sheet. The adapter is a fake; the image decoder and
// writer are replaced, so only what reaches the adapter is checked.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { clearPendingStore } from '@reps/backend';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { t } from '@reps/i18n';
import { tReport } from '@reps/i18n/catalog-report';
import type { AccountId } from '@reps/shared/ids';
import { err, ok } from '@reps/shared/result';
import { ScanFallbackSheet } from '../../../apps/web/src/domains/food/ui/ScanFallbackSheet.tsx';

const image = vi.hoisted(() => ({ prepareImage: vi.fn() }));
vi.mock('../../../apps/web/src/platform/image/index.ts', () => image);

const ME = 'acc-1' as AccountId;
type Send = (...args: unknown[]) => Promise<never>;
const written = new Blob(['clean'], { type: 'image/jpeg' });

beforeEach(() => {
  clearPendingStore();
  image.prepareImage.mockReset().mockResolvedValue({ ok: true, value: { blob: written, width: 1, height: 1 } });
});
afterEach(() => vi.unstubAllGlobals());

function open(report = vi.fn<Send>(async () => ok({}) as never), accountId: AccountId | undefined = ME) {
  render(
    <ScanFallbackSheet
      open
      reason="not_found"
      onEnterLabel={() => undefined}
      onCancel={() => undefined}
      {...(accountId ? { accountId } : {})}
      issues={{ reportCatalogIssue: report }}
    />,
  );
  return { report, user: userEvent.setup() };
}

const action = () => screen.queryByRole('button', { name: tReport('food.scan.report.action') });
const send = () => screen.getByRole('button', { name: tReport('food.scan.report.send') });
const description = () =>
  screen.getByRole('textbox', { name: tReport('food.scan.report.description') }) as HTMLTextAreaElement;
const photo = () => new File(['exif'], 'raft.jpg', { type: 'image/jpeg' });
const sentArgs = (report: ReturnType<typeof vi.fn<Send>>, call: number) =>
  report.mock.calls[call] as unknown as [{ description: string | null; photos: Blob[] }, { operationId: string }];

async function start(user: ReturnType<typeof userEvent.setup>) {
  await user.click(action() as HTMLElement);
}

describe('Task 335 CatalogReport', () => {
  test('without an account, or with F-135 off, the report is not offered', () => {
    open(vi.fn(), '' as AccountId);
    expect(action()).toBeNull();
  });

  test('with F-135 off the report is not offered', () => {
    vi.stubGlobal('__FEATURE_F_135__', false);
    open();
    expect(action()).toBeNull();
  });

  test('a report with neither text nor photo is refused and nothing is sent', async () => {
    const { report, user } = open();
    await start(user);
    await user.click(send());
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.catalogIssue.description.required'));
    expect(report).not.toHaveBeenCalled();
  });

  test('the description and the re-written photo are sent, never the chosen file', async () => {
    const { report, user } = open();
    await start(user);
    await user.type(description(), ' Lipsește. ');
    await user.upload(screen.getByLabelText(tReport('food.scan.report.photos')), photo());
    expect(screen.getByText('raft.jpg')).toBeTruthy();
    await user.click(send());
    expect((await screen.findByRole('status')).textContent).toBe(tReport('food.scan.report.sent'));
    const [prepared] = sentArgs(report, 0);
    expect(prepared.description).toBe('Lipsește.');
    expect(prepared.photos).toEqual([written]);
  });

  test('a photo the device cannot write again is refused and nothing is sent', async () => {
    image.prepareImage.mockResolvedValue({ ok: false, error: { kind: 'unreadable' } });
    const { report, user } = open();
    await start(user);
    await user.upload(screen.getByLabelText(tReport('food.scan.report.photos')), photo());
    await user.click(send());
    expect((await screen.findByRole('alert')).textContent).toBe(t('food.catalogIssue.photos.unreadable'));
    expect(report).not.toHaveBeenCalled();
  });

  test('a lost answer keeps the text and retries with the same operation id', async () => {
    const report = vi.fn<Send>(async () => ok({}) as never);
    report.mockResolvedValueOnce(err({ kind: 'unconfirmed' }) as never);
    const { user } = open(report);
    await start(user);
    await user.type(description(), 'Greșit');
    await user.click(send());
    expect((await screen.findByRole('alert')).textContent).toBe(tReport('food.scan.report.unconfirmed'));
    expect(description().value).toBe('Greșit');
    await user.click(screen.getByRole('button', { name: t('action.retry') }));
    expect(await screen.findByText(tReport('food.scan.report.sent'))).toBeTruthy();
    expect(sentArgs(report, 1)[1].operationId).toBe(sentArgs(report, 0)[1].operationId);
  });

  test('a refused upload names the photo; a changed report gets a new operation id', async () => {
    const report = vi.fn<Send>(async () => ok({}) as never);
    report.mockResolvedValueOnce(err({ kind: 'upload_refused', position: 1 }) as never);
    const { user } = open(report);
    await start(user);
    await user.type(description(), 'Greșit');
    await user.click(send());
    expect((await screen.findByRole('alert')).textContent).toBe(
      tReport('food.scan.report.photoRefused', { position: '1' }),
    );
    await user.type(description(), ' rău');
    expect(screen.queryByRole('alert')).toBeNull();
    await user.click(send());
    expect(await screen.findByText(tReport('food.scan.report.sent'))).toBeTruthy();
    expect(sentArgs(report, 1)[1].operationId).not.toBe(sentArgs(report, 0)[1].operationId);
  });
});
