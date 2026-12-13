import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { SourceAudit } from '../../docs/research/dashboard/app/src/components/SourceAudit.tsx';
import { decodeSourceSnapshot } from '../../docs/research/dashboard/app/src/sourceSnapshot.ts';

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
    expect(screen.getByText('conditional: OD-1 · Unresolved target')).toBeTruthy();
  });

  test('rejects a mismatched revision without displaying source records', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => snapshot() }));
    render(<SourceAudit head="1234567" lang="en" />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  test('rejects duplicate source identities and invalid relationship targets', () => {
    const duplicate = snapshot();
    duplicate.items.push(duplicate.items[0]!);
    expect(() => decodeSourceSnapshot(duplicate, revision)).toThrow('duplicate');
    const invalid = snapshot();
    Object.assign(invalid.items[0]!.relationships[0]!, { targetKey: 'proposal:PF-001' });
    expect(() => decodeSourceSnapshot(invalid, revision)).toThrow('relationship');
  });

  test('rejects inconsistent provenance and negative verification flags', () => {
    const mismatch = snapshot();
    mismatch.items[0]!.provenance.revision = 'c'.repeat(40);
    expect(() => decodeSourceSnapshot(mismatch, revision)).toThrow('item');
    const invalid = snapshot();
    invalid.items[0]!.verificationFlags = -1;
    expect(() => decodeSourceSnapshot(invalid, revision)).toThrow('item');
  });

  test('shows an explicit failure when the snapshot cannot load', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<SourceAudit head={revision.slice(0, 7)} lang="ro" />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});
