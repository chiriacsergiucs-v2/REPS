// WS-24 (ADR-023): the plan dashboard side of "Aprobă și creează WP". The owner's request goes to the workspace-approve
// function, which records it, starts the workspace-approve workflow once and records the outcome; the list of the
// owner's requests comes from the owner-only RPC. Both go through the backend client of network.ts (D-WS-59). Nothing
// here decides access: the database owner guard does.
import type { BackendClient } from './network.ts';

export type WpRequestStatus = 'requested' | 'dispatched' | 'dispatch_failed' | 'ambiguous';
export type WpRequest = {
  operationId: string;
  taskKey: string;
  approvalText: string;
  status: WpRequestStatus;
  createdAt: string;
};
export type WpIssue =
  'denied' | 'already_requested' | 'invalid_wp_request' | 'dispatch_failed' | 'ambiguous' | 'unavailable';

const STATUSES = new Set<string>(['requested', 'dispatched', 'dispatch_failed', 'ambiguous']);
const REPOSITORY = 'chiriacsergiucs-v2/RitM';

function asRequest(value: unknown): WpRequest | null {
  if (!value || typeof value !== 'object') return null;
  const v = value as Record<string, unknown>;
  if (
    typeof v.operationId !== 'string' ||
    typeof v.taskKey !== 'string' ||
    typeof v.approvalText !== 'string' ||
    typeof v.status !== 'string' ||
    !STATUSES.has(v.status) ||
    typeof v.createdAt !== 'string'
  ) {
    return null;
  }
  return {
    operationId: v.operationId,
    taskKey: v.taskKey,
    approvalText: v.approvalText,
    status: v.status as WpRequestStatus,
    createdAt: v.createdAt,
  };
}

/** The branch the workflow pushes for one request (`.github/workflows/workspace-approve.yml`). */
export function requestBranch(taskKey: string, operationId: string): string {
  return `claude/wp-request-${taskKey.toLowerCase()}-${operationId.slice(0, 8)}`;
}

/** Where the owner finds the run's draft pull request on GitHub. */
export function pullRequestSearch(taskKey: string, operationId: string): string {
  return `https://github.com/${REPOSITORY}/pulls?q=${encodeURIComponent(`is:pr head:${requestBranch(taskKey, operationId)}`)}`;
}

/** The default approval text: the owner's words, editable before sending; one line, at most 500 characters. */
export function defaultApproval(taskKey: string, title: string): string {
  return `Aprob ${taskKey} (${title.replace(/\s+/g, ' ').trim()}) ca pachet de lucru.`.slice(0, 500);
}

/** Whether a text can be sent: trimmed, 1 to 500 characters, no control character. */
export function validApproval(text: string): boolean {
  // eslint-disable-next-line no-control-regex -- the rule itself: no control character
  return text === text.trim() && text.length >= 1 && text.length <= 500 && !/[\u0000-\u001f\u007f]/.test(text);
}

/** The latest request for a task, newest first as the RPC lists them. */
export function latestFor(requests: readonly WpRequest[], taskKey: string): WpRequest | undefined {
  return requests.find((r) => r.taskKey === taskKey);
}

export function wpRequestGateway(client: Pick<BackendClient, 'rpc' | 'functions'>) {
  return {
    async list(): Promise<WpRequest[]> {
      const { data, error } = await client.rpc('workspace_list_wp_requests', { p_version: 1 });
      if (error) throw new Error(error.code === '42501' ? 'denied' : 'unavailable');
      if (!Array.isArray(data)) return [];
      return data.map(asRequest).filter((r): r is WpRequest => r !== null);
    },
    /** The owner saw the run fail without a pull request: frees the task; the same operation can be sent again. */
    async release(operationId: string): Promise<WpRequest> {
      const { data, error } = await client.rpc('workspace_settle_wp_request', {
        p_version: 1,
        p_operation_id: operationId,
        p_outcome: 'dispatch_failed',
        p_detail: 'run_failed',
      });
      if (error) throw new Error(error.code === '42501' ? 'denied' : 'unavailable');
      const value = asRequest(data);
      if (!value) throw new Error('unavailable');
      return value;
    },
    async send(request: {
      operationId: string;
      taskKey: string;
      approvalText: string;
      sourceSha: string;
    }): Promise<{ ok: true; value: WpRequest } | { ok: false; issue: WpIssue; value?: WpRequest }> {
      const { data, error } = await client.functions.invoke<unknown>('workspace-approve', { body: request });
      if (!error) {
        const value = asRequest(data);
        return value ? { ok: true, value } : { ok: false, issue: 'unavailable' };
      }
      // A refused or unanswered dispatch still carries the recorded request; a database refusal carries its code.
      let answer: unknown;
      try {
        const context: unknown = (error as { context?: unknown }).context;
        answer = context instanceof Response ? await context.json() : undefined;
      } catch {
        answer = undefined;
      }
      const value = asRequest(answer);
      if (value?.status === 'dispatch_failed' || value?.status === 'ambiguous') {
        return { ok: false, issue: value.status, value };
      }
      const code = (answer as { error?: unknown } | undefined)?.error;
      if (code === 'denied' || code === 'already_requested' || code === 'invalid_wp_request') {
        return { ok: false, issue: code };
      }
      return { ok: false, issue: 'unavailable' };
    },
  };
}

export const wpRequestCopy = {
  ro: {
    title: 'Creează pachetul de lucru',
    lead: 'Textul de mai jos este aprobarea ta, citată cu data în pachetul creat. Un clic pornește lucrul și deschide un pull request în schiță; nimic nu se unește sau publică singur.',
    approval: 'Aprobarea ta',
    send: 'Aprobă și creează WP',
    sending: 'Se trimite…',
    signIn: 'Conectează-te ca proprietar (Planificare privată) ca să creezi un pachet de lucru.',
    invalid: 'Textul trebuie să aibă între 1 și 500 de caractere, pe un singur rând.',
    noSource: 'Planul publicat nu are o revizie validă; reîncarcă pagina.',
    requested: 'Cerere înregistrată; pornirea lucrului nu este confirmată încă.',
    dispatched: 'Lucrul a pornit. Pull requestul în schiță apare pe GitHub după ce rularea se termină.',
    openPr: 'Caută pull requestul pe GitHub',
    dispatch_failed: 'GitHub a refuzat pornirea. Cererea este păstrată; poți încerca din nou.',
    ambiguous: 'GitHub nu a răspuns; lucrul poate fi pornit. Reîncercarea nu creează un al doilea pull request.',
    retry: 'Încearcă din nou',
    release: 'Rularea a eșuat fără pull request: eliberează cererea',
    denied: 'Doar proprietarul conectat poate crea un pachet de lucru.',
    already_requested: 'Există deja o cerere activă pentru această sarcină.',
    invalid_wp_request: 'Cererea nu este validă.',
    unavailable: 'Serviciul nu este disponibil acum. Încearcă din nou mai târziu.',
  },
  en: {
    title: 'Create the work package',
    lead: 'The text below is your approval, quoted with the date in the package it creates. One click starts the work and opens a draft pull request; nothing merges or deploys by itself.',
    approval: 'Your approval',
    send: 'Approve and create WP',
    sending: 'Sending…',
    signIn: 'Sign in as the owner (Private planning) to create a work package.',
    invalid: 'The text must be 1 to 500 characters on one line.',
    noSource: 'The published plan has no valid revision; reload the page.',
    requested: 'Request recorded; the start of the work is not confirmed yet.',
    dispatched: 'The work has started. The draft pull request appears on GitHub once the run ends.',
    openPr: 'Find the pull request on GitHub',
    dispatch_failed: 'GitHub refused to start it. The request is kept; you can try again.',
    ambiguous: 'GitHub did not answer; the work may have started. Retrying never opens a second pull request.',
    retry: 'Try again',
    release: 'The run failed with no pull request: release the request',
    denied: 'Only the signed-in owner can create a work package.',
    already_requested: 'A live request for this task already exists.',
    invalid_wp_request: 'The request is not valid.',
    unavailable: 'The service is unavailable now. Try again later.',
  },
} as const;
