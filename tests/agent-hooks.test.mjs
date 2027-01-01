// The edit and stop hooks of .claude/settings.json must never fail a session (owner request 2026-12-30).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'vitest';
import { fileURLToPath } from 'node:url';

const hook = (name) => fileURLToPath(new URL(`../.claude/hooks/${name}`, import.meta.url));
const run = (name, input, root) =>
  spawnSync(process.execPath, [hook(name)], {
    input: typeof input === 'string' ? input : JSON.stringify(input),
    env: { ...process.env, CLAUDE_PROJECT_DIR: root },
  }).status;

// A project without node_modules: both hooks must skip instead of failing.
const bare = () => {
  const root = mkdtempSync(path.join(tmpdir(), 'hooks-'));
  spawnSync('git', ['init', '-q'], { cwd: root });
  writeFileSync(path.join(root, 'a.ts'), 'const a   = 1\n');
  return root;
};

test('format-edit never blocks', () => {
  const root = bare();
  assert.equal(run('format-edit.mjs', 'not json', root), 0);
  assert.equal(run('format-edit.mjs', { tool_input: {} }, root), 0);
  assert.equal(run('format-edit.mjs', { tool_input: { file_path: path.join(root, 'a.ts') } }, root), 0);
  assert.equal(run('format-edit.mjs', { tool_input: { file_path: '/etc/hosts' } }, root), 0);
});

test('stop-check passes without dependencies, on bad input and on the second stop', () => {
  const root = bare();
  assert.equal(run('stop-check.mjs', 'not json', root), 0);
  assert.equal(run('stop-check.mjs', {}, root), 0);
  assert.equal(run('stop-check.mjs', { stop_hook_active: true }, root), 0);
});

test('stop-check holds a Haiku worker that wrote through Bash, and leaves Explore alone', () => {
  const root = bare();
  // A formatter that always fails stands in for a badly formatted file.
  mkdirSync(path.join(root, 'node_modules/.bin'), { recursive: true });
  writeFileSync(path.join(root, 'node_modules/.bin/prettier'), '#!/bin/sh\nexit 1\n', { mode: 0o755 });
  const transcript = path.join(root, 'node_modules/agent.jsonl');
  const block = { type: 'tool_use', name: 'Bash' };
  writeFileSync(transcript, JSON.stringify({ message: { model: 'claude-haiku-5-5', content: [block] } }));
  const stop = (agent_type) =>
    run('stop-check.mjs', { hook_event_name: 'SubagentStop', agent_type, agent_transcript_path: transcript }, root);
  assert.equal(stop('typescript-pro'), 2);
  assert.equal(stop('Explore'), 0);
});
