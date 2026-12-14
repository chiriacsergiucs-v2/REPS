import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { Workspace } from '../../../docs/research/dashboard/app/src/views/Workspace.tsx';
import type { SourceSnapshot } from '../../../docs/research/dashboard/app/src/sourceSnapshot.ts';
import type { WorkspaceEvidence } from '../../../docs/research/dashboard/app/src/workspaceList.ts';

const revision = 'a'.repeat(40);
vi.mock('../../../docs/research/dashboard/app/src/ctx.tsx', () => ({
  useApp: () => ({ lang: 'en', data: { plan: { meta: { head: 'a'.repeat(7) } } } }),
  useLocale: () => 'en-US',
  useT: () => () => 'Workspace',
}));

const snapshot: SourceSnapshot = {
  schemaVersion: 1,
  revision,
  items: ['PF-001', 'PF-002'].map((sourceId) => ({
    key: `proposal:${sourceId}`,
    sourceId,
    kind: 'proposal',
    title: `Proposal ${sourceId}`,
    raw: { id: sourceId },
    provenance: { sourceId, revision, paths: ['docs/source.md'], fingerprint: 'b'.repeat(64) },
    verificationFlags: 0,
    relationships: [],
  })),
  queue: [],
};

const evidence: WorkspaceEvidence = {
  revision,
  asOf: Date.UTC(2026, 11, 13),
  items: new Map([['proposal:PF-001', { needsApproval: true, priority: 'critical' }]]),
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '#/');
});

test('DP-02 renders confirmed matches and clears them when evidence is withdrawn', async () => {
  window.history.replaceState(null, '', '#/workspace?approval=required');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => snapshot }));
  const { rerender } = render(<Workspace evidence={evidence} />);
  expect(await screen.findByText('Proposal PF-001')).toBeTruthy();
  expect(screen.queryByText('Proposal PF-002')).toBeNull();
  expect(screen.getByText('Approval requirement · Some records lack evidence')).toBeTruthy();
  // G-126: the evidence view has no WCAG 2.2 A or AA violation AccessLint finds in jsdom.
  expect(document.body).toBeAccessible();

  rerender(<Workspace />);
  expect(screen.queryByText('Proposal PF-001')).toBeNull();
  expect(screen.getByText('No confirmed matches in the available evidence.')).toBeTruthy();
});
