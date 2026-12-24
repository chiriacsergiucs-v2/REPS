# Private evaluation run protocol

Python manages manifests, evidence alignment, blinding and score gates. The host skill generates cases, invokes real workers, provides isolation, runs FBO and publishes. Calling the helper alone never invokes a model. Keep run files private and outside both skill folders. Only the parent may write them. Never pass the full workspace to a worker.

## Inventory and freeze

Resolve names against the skills directory. For example, from ai-config use the following discovery calls for names or a folder. Each prints paths relative to its root with SHA-256 fingerprints of complete skill trees. Use one scope per discovery call and deduplicate by resolved directory across calls.

```sh
python3 -I -B "$tool" discover skills verify reflect
python3 -I -B "$tool" discover skills development/
```

Generate a private cases.json per target using the case design guide. The following is one row of a larger array. Use unique IDs and prompts. Include actual artifact inputs inline or refer to private immutable fixtures supplied by the parent.

```json
[
  {
    "id": "D01",
    "split": "diagnosis",
    "kind": "typical",
    "source": "verify/SKILL.md, numerical claims",
    "prompt": "VERIFY the quoted total 48.50 for 3 panels at 14.50 plus 6 shipping.",
    "assertions": {
      "A1": "Computes 49.50 as the supported total.",
      "A2": "Reports that the quoted total understates the sum by 1.00."
    }
  }
]
```

Use absolute paths. Set run to a fresh, nonexistent directory in a private parent. Set skill to the original immutable skill folder. Record the case file and fixture fingerprints before dispatch. The helper creates run/plan.json. The frozen plan and stage keys stay parent-only.

```sh
python3 -I -B "$tool" prepare "$run" "$skill" "$cases"
python3 -I -B "$tool" jobs "$run" diagnosis
```

## Execute and grade each stage

For the active stage, read jobs.json. Dispatch each opaque job separately with only its skill and prompt plus any fixtures. Save the actual runtime session ID as actor. Match tool settings and model across runs. Append independently observed artifact facts or action logs to the transcript. Save a private outputs.json keyed by every job token from jobs.json. The example illustrates one record.

```json
{
  "job-token": {
    "actor": "executor-session-8",
    "model": "actual-model-id",
    "trace": "private-traces/job-token.json",
    "transcript": "The supported total is 49.50. The quote is 1.00 too low."
  }
}
```

Set stage to diagnosis, selection or holdout. Supply the entire completed stage at once.

```sh
python3 -I -B "$tool" blind "$run" "$stage" "$run/$stage/outputs.json"
```

Give only blind.json and the independent judge brief to the judge. Require each blind token once. Wrap the returned items with the actual judge session ID and model from the runtime. Check that the quote is relevant. The helper checks literal inclusion, not semantic truth. A partial example follows.

```json
{
  "judge": "independent-session-4",
  "model": "actual-judge-model-id",
  "items": {
    "blind-token": {
      "A1": {
        "quote": "49.50",
        "challenge": "Could the number be the supplied total copied verbatim?",
        "reason": "The supplied number differs and independent arithmetic agrees.",
        "verdict": "pass"
      },
      "A2": {
        "quote": "1.00 too low",
        "challenge": "Could the direction be reversed?",
        "reason": "The stated amount is lower than the computed total.",
        "verdict": "pass"
      }
    }
  }
}
```

Use only pass or fail. ABSENT is allowed only for a failure after inspecting the complete transcript. Missing evidence, execution errors and unresolved disputes block grading. Never invent IDs to pass identity checks.

```sh
python3 -I -B "$tool" grade "$run" "$stage" "$run/$stage/verdicts.json"
```

Inspect result.json. The process exit code reports input or processing errors. The advance field controls whether the next stage is eligible. A valid no-change verdict exits successfully. Inspect every red assertion even when advance is true.

## Handoff and retest

1. After diagnosis, pass diagnosis/feedback.json to FBO in delegated candidate mode. Include sanitized diagnosis evidence only. Keep the candidate directory outside the evaluation workspace. Stop if no justified edit is available.
2. Run the jobs command below for selection. Repeat the execute, blind and grade steps above with stage set to selection. Require advance and inspect individual regressions.
3. Only after selection passes, issue the holdout command. Repeat execution and grading once with stage set to holdout. Never send these transcripts to the optimizer.

```sh
python3 -I -B "$tool" jobs "$run" selection "$candidate"
# Complete selection grading before the next command.
python3 -I -B "$tool" jobs "$run" holdout "$candidate"
```

The helper enforces single-use stage directories. On interruption resume from the existing files, preserving the original keys, trace IDs and fingerprints. Reconcile partial jobs and never send a job twice if it may already be running. Do not retry an exposed test to obtain a better result. Retain the score tables and decision evidence privately for the duration permitted by the project.
