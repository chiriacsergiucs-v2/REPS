# Local progress and recovery

Run the bundled helper from the project root using Python 3.9+ and Git. Only the parent writes state, serially. Use a unique directory per goal and worktree in the local Git directory, plus one per batch split into its own PR. Reuse its path on resume. Keep a portable summary in the existing goal ledger. Local state does not follow a clone or cloud session.

```sh
tool="${CLAUDE_SKILL_DIR}/scripts/progress.py"
dir="$(git rev-parse --git-path goal-runner/G1)"
mkdir -p "$dir"
progress() { python3 -I -B "$tool" "$dir/plan.json" "$dir/state.json" "$@"; }
```

Replace G1 with safe IDs. Use only a trusted installed helper and paths. Keep secrets and raw logs out of plan and state. For installations without the helper or Git, use the same fields and checks in the project ledger. A failed validation requires reconciliation before proceeding.

## Plan

Write plan.json before execution. Copy the complete IDs the plan covers out of the goal and cross-check both directions. Each ask and task lists all its required local check IDs. Define each check once. Include the environment, dependency and tool versions relevant to reuse in context. Update whenever those inputs change. Use distinct proofs for specialist reviews, the failing regression case and the passing fix. The independent combined review is always required and implicit.

```json
{
  "context": "Python 3.11, locked dependencies, Linux",
  "writers": ["worker-1", "parent"],
  "asks": {"A1": ["C1", "C2"]},
  "tasks": {"T1": ["C1", "C2"]},
  "checks": {"C1": "regression reproduces on old build", "C2": "fixed build passes"},
  "version": "board revision + renderer version + export options",
  "outputs": {"F01": "out/01.png", "F02": "out/02.png"}
}
```

## Outputs

Omit version and outputs when unused. For an export-only manifest just those two fields suffice. Use the complete expected set, a source fingerprint independent of generated outputs and distinct paths. Run `progress pending` on entry, recovery and finish. Only reuse files with a matching version, path and SHA-256. After checking format, dimensions and rendered content, run `progress save F01 F02` for newly verified IDs. Record actual delivery receipts separately. On recovery reconcile receipts before resending. A changed version invalidates the batch. Use separate manifests for independent source groups.

## Local verification

Refresh the target ref first. Capture full head and base IDs **before** running the checks. Record only observed results. Use the same tested IDs for each subsequent record.

```sh
head_id=$(git rev-parse HEAD)
base_id=$(git rev-parse origin/main)
progress record origin/main "$head_id" "$base_id" C1 pass "red test log L1"
progress record origin/main "$head_id" "$base_id" C2 pass "green test log L2"
progress record origin/main "$head_id" "$base_id" review pass "review R1" --reviewer reviewer-2
progress status origin/main
```

Use fail or blocked with a reason when applicable. Status prints remaining checks per task and ask. Exit 0 means the requested operation succeeded, 1 means outstanding work for status or pending, 2 means invalid input or checkout. A new plan, head or target invalidates local evidence. A dirty checkout blocks recording and status. Reconcile any missing, corrupt or incompatible state against the original evidence. Never copy a pass onto a different revision without revalidation.

The helper checks reported coverage and distinct reviewer IDs. It cannot authenticate identities, execute tests, validate log contents, discover omitted requirements or check live CI. Inspect source evidence, compare the ledger to the goal, confirm independence and check remote gates separately. Never treat a local pass as authorization to merge.
