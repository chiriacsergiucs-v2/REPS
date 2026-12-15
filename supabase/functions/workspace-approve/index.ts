// WS-24 (ADR-023): Deno entry of the workspace-approve function. Wires the pure handler to the caller-scoped database
// client and to GitHub's workflow-dispatch endpoint. Workspace only: the V1 app keeps no edge function (ADR-006).
//
// Configuration (function secrets, never in the repository):
// - GITHUB_DISPATCH_TOKEN: a fine-grained token for chiriacsergiucs-v2/RitM with "Actions: write" and nothing else.
// - WORKSPACE_ALLOWED_ORIGIN: the dashboard's origin, for example https://chiriacsergiucs-v2.github.io.
// SUPABASE_URL and SUPABASE_ANON_KEY are provided by the platform.
import { createClient } from 'npm:@supabase/supabase-js@2.120.0';
import { dispatchOutcome, handle, type Rpc, type WorkflowInputs } from './handler.ts';

const REPOSITORY = 'chiriacsergiucs-v2/RitM';
const WORKFLOW = 'workspace-approve.yml';

async function dispatch(inputs: WorkflowInputs): Promise<'dispatched' | 'refused' | 'unknown'> {
  const token = Deno.env.get('GITHUB_DISPATCH_TOKEN');
  if (!token) return 'refused';
  try {
    const res = await fetch(`https://api.github.com/repos/${REPOSITORY}/actions/workflows/${WORKFLOW}/dispatches`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ ref: 'main', inputs }),
      signal: AbortSignal.timeout(10_000),
    });
    return dispatchOutcome(res.status);
  } catch {
    return dispatchOutcome(null);
  }
}

Deno.serve(async (request: Request) => {
  const authorization = request.headers.get('Authorization');
  let rpc: Rpc | null = null;
  if (authorization?.startsWith('Bearer ')) {
    const client = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    rpc = async (name, args) => {
      const { data, error } = await client.rpc(name, args);
      return { data, error: error ? { code: error.code, message: error.message } : null };
    };
  }
  let body: unknown = null;
  if (request.method === 'POST') {
    try {
      body = await request.json();
    } catch {
      body = null;
    }
  }
  const answer = await handle(
    { method: request.method, origin: request.headers.get('Origin'), body },
    {
      rpc,
      dispatch,
      allowedOrigin: Deno.env.get('WORKSPACE_ALLOWED_ORIGIN') ?? '',
      today: () => new Date().toISOString().slice(0, 10),
    },
  );
  return new Response(answer.body === null ? null : JSON.stringify(answer.body), {
    status: answer.status,
    headers: { ...answer.headers, ...(answer.body === null ? {} : { 'Content-Type': 'application/json' }) },
  });
});
