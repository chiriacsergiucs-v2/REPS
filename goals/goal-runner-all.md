# Goal: goal-runner-all — ready, then design, then ask, one by one

A live goal file (owner request 2026-12-21). It runs the three shortcuts in a fixed order, one at a time, never in
parallel: each step ends (merged, or reported) before the next begins. Rules live once in the three goal files; this file
only sets the order.

## Order

1. `goals/goal-runner-ready.md`: build every ready task and feature.
2. `goals/goal-runner-design.md`: draw or redraw the boards that are new or changed (it reads the repository again, so
   screens that step 1 built are included).
3. `goals/goal-runner-ask.md`: ask the owner what still blocks tasks, with a recommended option and the reason.

## Standing rules

- Sequential: step N+1 starts only when step N has reported its end report. Merge is on by default (goal-runner skill),
  so step N's pull requests are merged before step N+1 reads the repository.
- An empty step is reported in one line (`ready: nothing ready`, `design: no board needs drawing`) and the next step starts.
- A stop condition (`docs/flow-07/operating-model.md` §7.2) in a step stops that step; the run reports it and goes on to
  the next step unless the stop concerns the whole repository (a red `main`, a security-sensitive action), then it stops.
- Step 3 asks the owner; steps 1 and 2 never ask except as their goal files say. Questions answered in step 3 free tasks:
  the final report says so and names `goal-runner-all` or `goal-runner-ready` as the next run (it is not started
  automatically).
- Maker and the execution-plan estimate follow each step's own goal file; the parent keeps one progress log
  (`docs/goal-progress.md`), one pull request per wave.

## Done when

- Each of the three steps ended with its own end report (done, reported as empty, or stopped with a reason), and the final
  report lists them in order with pushed, merged, deployed and live-verified stated separately.
