import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Workspace } from '../../../docs/research/dashboard/app/src/views/Workspace.tsx';
import type { SourceSnapshot } from '../../../docs/research/dashboard/app/src/sourceSnapshot.ts';

const revision = 'a'.repeat(40);
vi.mock('../../../docs/research/dashboard/app/src/ctx.tsx', () => ({
  useApp: () => ({ lang: 'en', data: { plan: { meta: { head: 'a'.repeat(7) } } } }),
  useLocale: () => 'en-US',
  useT: () => () => 'Workspace',
}));

const snapshot: SourceSnapshot = {
  schemaVersion: 1,
  revision,
  items: [
    {
      key: 'decision:PO-001',
      sourceId: 'PO-001',
      kind: 'decision',
      title: 'Open question',
      raw: { id: 'PO-001', title: 'Open question' },
      provenance: { sourceId: 'PO-001', revision, paths: ['docs/source.md'], fingerprint: 'b'.repeat(64) },
      verificationFlags: 0,
      relationships: [],
    },
  ],
  queue: [],
};

// jsdom has no modal dialog support; opening is enough for this check.
HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
  this.setAttribute('open', '');
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '#/');
});

test('WS-T-09-01 links an open question (PO) record to its original dashboard page', async () => {
  window.history.replaceState(null, '', '#/workspace?item=decision%3APO-001');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => snapshot }));
  render(<Workspace />);
  const link = await screen.findByRole('link', { name: 'Open original dashboard view', hidden: true });
  expect(link.getAttribute('href')).toBe('#/PO-001');
});

test('the outside-scope quick view covers every scope class except selected (owner decision 2026-12-13)', async () => {
  window.history.replaceState(null, '', '#/workspace');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => snapshot }));
  render(<Workspace />);
  const link = await screen.findByRole('link', { name: 'Outside scope', hidden: true });
  const scopes = new URLSearchParams(link.getAttribute('href')?.split('?')[1]).getAll('scope');
  expect(scopes.sort()).toEqual(['mixed', 'nearest selected', 'not in register', 'not selected']);
});

test('G-120 closing a drawer opened from the list goes back one history entry', async () => {
  window.history.replaceState(null, '', '#/workspace');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => snapshot }));
  const back = vi.spyOn(window.history, 'back').mockImplementation(() => undefined);
  const before = window.history.length;
  render(<Workspace />);
  const [row] = await screen.findAllByRole('button', { name: /^PO-001/ });
  if (!row) throw new Error('row missing');
  fireEvent.click(row);
  expect(window.location.hash).toContain('item=decision%3APO-001');
  expect(window.history.length).toBe(before + 1);
  const close = await screen.findByRole('button', { name: 'Close record', hidden: true });
  fireEvent.click(close);
  fireEvent.click(close);
  try {
    // A second Close before the route changes must not go back a second entry.
    expect(back).toHaveBeenCalledTimes(1);
  } finally {
    back.mockRestore();
  }
});

test('G-120 closing a deep-linked drawer replaces the entry instead of leaving the page', async () => {
  window.history.replaceState(null, '', '#/workspace?item=decision%3APO-001');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => snapshot }));
  const back = vi.spyOn(window.history, 'back');
  const before = window.history.length;
  render(<Workspace />);
  fireEvent.click(await screen.findByRole('button', { name: 'Close record', hidden: true }));
  try {
    expect(back).not.toHaveBeenCalled();
    expect(window.location.hash).not.toContain('item=');
    expect(window.history.length).toBe(before);
    expect(window.history.state).toBeNull();
  } finally {
    back.mockRestore();
  }
});
