// PreToolUse hook for the Agent tool: refuses (exit 2) a generic subagent spawned without a model, because it
// silently runs on the main session's model. Named agents pick their model in their own file. Fails open.
import process from 'node:process';

const GENERIC = new Set(['general-purpose', 'claude']);

let raw = '';
for await (const chunk of process.stdin) raw += chunk;

let input = {};
try {
  input = JSON.parse(raw).tool_input ?? {};
} catch {
  process.exit(0);
}

if (!input.model && GENERIC.has(input.subagent_type || 'general-purpose')) {
  process.stderr.write(
    'Blocked by .claude/hooks/agent-gate.mjs: name a model for a generic subagent (haiku for search and mechanical ' +
      'work, sonnet for judgment, opus for design), or use the Explore or builder agent.\n',
  );
  process.exit(2);
}
