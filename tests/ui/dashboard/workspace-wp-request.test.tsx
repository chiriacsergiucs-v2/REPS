// WS-24 "Aprobă și creează WP" (WS-T-OPS-02, WS-T-OPS-03): hidden without the Workspace backend, a sign-in hint when signed out,
// one request with the owner's text and the published revision, the recorded outcome, and a retry that reuses the
// same operation id and text. The backend client is a fake; the function and SQL sides have their own tests.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const env = vi.hoisted(() => ({
  configured: true,
  planning: null as unknown,
}));
vi.mock('../../../docs/research/dashboard/app/src/planning.tsx', () => ({
  get planningConfigured() {
    return env.configured;
  },
  usePlanning: () => env.planning,
}));
vi.mock('../../../docs/research/dashboard/app/src/ctx.tsx', () => ({ useApp: () => ({ lang: 'ro' }) }));

const { WpRequestPanel } = await import('../../../docs/research/dashboard/app/src/components/WpRequestPanel.tsx');
const { wpRequestCopy, defaultApproval } = await import('../../../docs/research/dashboard/app/src/wpRequest.ts');
const ro = wpRequestCopy.ro;
const revision = 'b'.repeat(40);

type Row = { operationId: string; taskKey: string; approvalText: string; status: string; createdAt: string };
function client(rows: Row[], answers: { data: unknown; error: unknown }[]) {
  const invoke = vi.fn(async () => answers.shift() ?? { data: null, error: new Error('none') });
  return {
    rpc: vi.fn(async () => ({ data: rows, error: null })),
    functions: { invoke },
  };
}
const failure = (body: unknown) => ({ data: null, error: { context: new Response(JSON.stringify(body)) } });
function signIn(c: ReturnType<typeof client>) {
  env.planning = { client: c, state: { phase: 'ready' }, source: { revision } };
}

beforeEach(() => {
  env.configured = true;
  env.planning = null;
});
afterEach(cleanup);

describe('WS-T-OPS-02 WS-T-OPS-03 the plan task action', () => {
  test('nothing is shown without the Workspace backend', () => {
    env.configured = false;
    const { container } = render(<WpRequestPanel taskKey="PT-046" title="Water goal" />);
    expect(container.innerHTML).toBe('');
  });

  test('signed out, it asks the owner to sign in and offers no button', () => {
    render(<WpRequestPanel taskKey="PT-046" title="Water goal" />);
    expect(screen.getByText(ro.signIn)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('one click sends the owner text and the published revision, then shows the started run', async () => {
    const started: Row = {
      operationId: '11111111-0000-4000-8000-000000000001',
      taskKey: 'PT-046',
      approvalText: defaultApproval('PT-046', 'Water goal'),
      status: 'dispatched',
      createdAt: '2026-12-15T08:00:00Z',
    };
    const c = client([], [{ data: started, error: null }]);
    signIn(c);
    render(<WpRequestPanel taskKey="PT-046" title="Water goal" />);
    const field = screen.getByLabelText(ro.approval) as HTMLInputElement;
    expect(field.value).toBe('Aprob PT-046 (Water goal) ca pachet de lucru.');
    await userEvent.click(screen.getByRole('button', { name: ro.send }));
    expect(c.functions.invoke).toHaveBeenCalledWith('workspace-approve', {
      body: expect.objectContaining({
        taskKey: 'PT-046',
        approvalText: 'Aprob PT-046 (Water goal) ca pachet de lucru.',
        sourceSha: revision,
      }),
    });
    expect(await screen.findByText(ro.dispatched)).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    const link = screen.getByRole('link', { name: ro.openPr }) as HTMLAnchorElement;
    expect(decodeURIComponent(link.href)).toContain('head:claude/wp-request-pt-046-11111111');
  });

  test('a multi-line or empty text cannot be sent', async () => {
    signIn(client([], []));
    render(<WpRequestPanel taskKey="PT-046" title="Water goal" />);
    const field = screen.getByLabelText(ro.approval);
    await userEvent.clear(field);
    expect(screen.getByText(ro.invalid)).toBeTruthy();
    expect((screen.getByRole('button', { name: ro.send }) as HTMLButtonElement).disabled).toBe(true);
  });

  test('an unanswered start is shown and retried with the same operation id and text', async () => {
    const pending: Row = {
      operationId: '22222222-0000-4000-8000-000000000002',
      taskKey: 'PT-046',
      approvalText: 'Aprob PT-046.',
      status: 'ambiguous',
      createdAt: '2026-12-15T08:00:00Z',
    };
    const c = client([pending], [failure({ ...pending, status: 'ambiguous' })]);
    signIn(c);
    render(<WpRequestPanel taskKey="PT-046" title="Water goal" />);
    expect(await screen.findByText(ro.ambiguous)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: ro.retry }));
    expect(c.functions.invoke).toHaveBeenCalledWith('workspace-approve', {
      body: expect.objectContaining({ operationId: pending.operationId, approvalText: 'Aprob PT-046.' }),
    });
  });

  test('a refusal by the owner guard is shown and nothing is recorded as started', async () => {
    const c = client([], [failure({ error: 'denied' })]);
    signIn(c);
    render(<WpRequestPanel taskKey="PT-046" title="Water goal" />);
    await userEvent.click(screen.getByRole('button', { name: ro.send }));
    expect(await screen.findByText(ro.denied)).toBeTruthy();
    expect(screen.queryByText(ro.dispatched)).toBeNull();
  });
});
