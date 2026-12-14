import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { SourceAudit } from '../../../docs/research/dashboard/app/src/components/SourceAudit.tsx';
import { decodeSourceSnapshot } from '../../../docs/research/dashboard/app/src/sourceSnapshot.ts';

const revision = 'a'.repeat(40);
const fingerprint = 'b'.repeat(64);
const path = 'docs/research/ritm-implementation-plan.md';
const snapshot = () => ({
  schemaVersion: 1,
  revision,
  items: [
    {
      key: 'proposal:PF-001',
      sourceId: 'PF-001',
      kind: 'proposal',
      title: 'Source proposal',
      raw: { id: 'PF-001', effort: null },
      provenance: { sourceId: 'PF-001', revision, paths: [path], fingerprint },
      verificationFlags: 2,
      relationships: [{ kind: 'conditional', sourceId: 'OD-1', targetKey: null, sourcePath: path }],
    },
  ],
  queue: [],
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('WS-T-01 public source identity inspection', () => {
  test('retains a conditional edge and an unresolved target without treating it as hard', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => snapshot() }));
    render(<SourceAudit head={revision.slice(0, 7)} lang="en" />);
    await screen.findByText(revision);
    fireEvent.change(screen.getByRole('textbox', { name: 'Source ID' }), { target: { value: 'pf-001' } });
    expect(screen.getByText('proposal:PF-001')).toBeTruthy();
    expect(screen.getByText(path)).toBeTruthy();
    expect(screen.getByText(fingerprint)).toBeTruthy();
    expect(screen.getByText('VERIFY flags: 2')).toBeTruthy();
    expect(screen.getByText('conditional: OD-1 · Unresolved target')).toBeTruthy(); // G-126: the audit view has no WCAG 2.2 A or AA violation AccessLint finds in jsdom.
    expect(document.body).toBeAccessible();
  });

  test('rejects a mismatched revision without displaying source records', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => snapshot() }));
    render(<SourceAudit head="1234567" lang="en" />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  test('hides the previous revision while a new snapshot is pending', async () => {
    const fetch = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => snapshot() });
    fetch.mockImplementation(() => new Promise(() => undefined));
    vi.stubGlobal('fetch', fetch);
    const { rerender } = render(<SourceAudit head={revision.slice(0, 7)} lang="en" />);
    await screen.findByText(revision);
    rerender(<SourceAudit head="1234567" lang="en" />);
    expect(screen.queryByText(revision)).toBeNull();
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByRole('status')).toBeTruthy();
  });

  test('rejects duplicate source identities and invalid relationship targets', () => {
    const duplicate = snapshot();
    const [item] = duplicate.items;
    if (!item) throw new Error('Missing fixture item');
    duplicate.items.push(item);
    expect(() => decodeSourceSnapshot(duplicate, revision)).toThrow('duplicate');
    const invalid = snapshot();
    const [edge] = invalid.items[0]?.relationships ?? [];
    if (!edge) throw new Error('Missing fixture edge');
    Object.assign(edge, { targetKey: 'proposal:PF-001' });
    expect(() => decodeSourceSnapshot(invalid, revision)).toThrow('relationship');
  });

  test('rejects an unresolved relationship when its source exists', () => {
    const invalid = snapshot();
    const [edge] = invalid.items[0]?.relationships ?? [];
    if (!edge) throw new Error('Missing fixture edge');
    edge.sourceId = 'PF-001';
    expect(() => decodeSourceSnapshot(invalid, revision)).toThrow('relationship');
  });

  test('rejects non-decision queue targets and non-numeric positions', () => {
    const invalid = snapshot();
    const row = { order: '1', key: 'proposal:PF-001', fingerprint, sourcePath: path };
    expect(() => decodeSourceSnapshot({ ...invalid, queue: [row] }, revision)).toThrow('queue');
    const [item] = invalid.items;
    if (!item) throw new Error('Missing fixture item');
    item.kind = 'decision';
    item.key = 'decision:PF-001';
    row.key = item.key;
    expect(decodeSourceSnapshot({ ...invalid, queue: [row] }, revision).queue).toEqual([row]);
    row.order = 'first';
    expect(() => decodeSourceSnapshot({ ...invalid, queue: [row] }, revision)).toThrow('queue');
  });

  test('exposes original unknown fields and queue identity on inspection', async () => {
    const data = snapshot();
    const [item] = data.items;
    if (!item) throw new Error('Missing fixture item');
    item.kind = 'decision';
    item.key = 'decision:PF-001';
    const queue = [{ order: '7', key: item.key, fingerprint: 'c'.repeat(64), sourcePath: path }];
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ ...data, queue }) }));
    render(<SourceAudit head={revision} lang="en" />);
    await screen.findByText(revision);
    fireEvent.change(screen.getByRole('textbox', { name: 'Source ID' }), { target: { value: 'PF-001' } });
    expect(screen.getByText('Queue position: 7')).toBeTruthy();
    expect(screen.getByText('c'.repeat(64))).toBeTruthy();
    expect(screen.getByText('Original source fields')).toBeTruthy();
    expect(screen.getByText(/"effort": null/)).toBeTruthy();
  });

  test('rejects inconsistent provenance and negative verification flags', () => {
    const mismatch = snapshot();
    const [item] = mismatch.items;
    if (!item) throw new Error('Missing fixture item');
    item.provenance.revision = 'c'.repeat(40);
    expect(() => decodeSourceSnapshot(mismatch, revision)).toThrow('item');
    const invalid = snapshot();
    const [invalidItem] = invalid.items;
    if (!invalidItem) throw new Error('Missing fixture item');
    invalidItem.verificationFlags = -1;
    expect(() => decodeSourceSnapshot(invalid, revision)).toThrow('item');
  });

  test('shows an explicit failure when the snapshot cannot load', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<SourceAudit head={revision.slice(0, 7)} lang="ro" />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
