// WS-24 workspace-approve.yml (ADR-023): shape checks the generic workflow lint does not make. Text-level, like
// tests/ci/deploy-workflow.test.ts (no YAML parser dependency).
import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';

const wf = readFileSync('.github/workflows/workspace-approve.yml', 'utf8');
const jobBlock = (job: string) => {
  const start = wf.indexOf(`\n  ${job}:\n`);
  const next = wf.slice(start + 1).search(/\n {2}[\w-]+:\n/);
  return next === -1 ? wf.slice(start) : wf.slice(start, start + 1 + next);
};
const author = jobBlock('author');
const publish = jobBlock('publish');
const code = (text: string) =>
  text
    .split('\n')
    .filter((l) => !/^\s*#/.test(l))
    .join('\n');

describe('WS-24 workspace-approve.yml', () => {
  test('WS-T-24-01 it starts only by dispatch, and Claude Code is an exact version with the subscription token', () => {
    const on = wf.slice(wf.indexOf('\non:'), wf.indexOf('\npermissions:'));
    expect(on).toContain('workflow_dispatch:');
    expect(on).not.toMatch(/\bpull_request|\bpush:|\bschedule:|workflow_run/);
    expect(author).toMatch(/npm install --global @anthropic-ai\/claude-code@\d+\.\d+\.\d+\n/);
    expect(code(wf).match(/secrets\.[A-Z_]+/g)).toEqual(['secrets.CLAUDE_CODE_OAUTH_TOKEN']);
    expect(code(wf)).not.toMatch(/ANTHROPIC_API_KEY/);
  });

  test('WS-T-24-02 the model job reads only; the publisher runs no model and no repository script', () => {
    expect(author).toMatch(/permissions:\n\s+contents: read\n\s+outputs:/);
    expect(author).toContain('persist-credentials: false');
    expect(code(author)).toContain('secrets.CLAUDE_CODE_OAUTH_TOKEN');
    expect(code(publish)).not.toMatch(
      /secrets\.|claude -p|claude-code|^\s+(?:run: )?pnpm |actions\/setup|npm install/m,
    );
    // Both jobs refuse a patch path outside docs/.
    expect(author).toContain("grep -v '^docs/'");
    expect(publish).toContain('git apply --numstat');
    expect(publish).toContain("grep -v '^docs/'");
    // The owner's inputs reach the scripts as environment variables only, never as expressions inside `run`.
    const runs = code(wf).match(/run: \|[\s\S]*?(?=\n {6}- |\n {2}\w|$)/g) ?? [];
    for (const run of runs) expect(run).not.toMatch(/\$\{\{\s*inputs\./);
  });

  test('WS-T-24-04 it opens a draft pull request and never merges or deploys', () => {
    expect(publish).toContain('-F draft=true');
    expect(code(wf)).not.toMatch(/\/merge\b|merge_method|gh pr merge|deploy-pages|supabase |pages: write|id-token/);
    expect(publish).toMatch(/permissions:\n\s+contents: write\n\s+pull-requests: write\n/);
    expect(code(wf)).toMatch(/^permissions:\n {2}contents: read\n/m);
  });

  test('WS-T-OPS-03 one run at a time, none cancelled, and an existing branch makes the run a no-op', () => {
    expect(wf).toMatch(/concurrency:\n(?:\s+#.*\n)*\s+group: workspace-approve\n\s+cancel-in-progress: false/);
    expect(author).toContain('echo "skip=true"');
    expect(publish).toContain("if: needs.author.outputs.skip != 'true'");
  });
});
