# Trial, 2026-12-31

49 tasks against the 65 agent files of furniture-builder: the 27 agent picks of four finished goals (`wizard-rework`, `phone-drag-speed`, `project-edit-speed`, `room-glb-import`), 10 tasks given a plainly wrong agent and 12 given a near miss, such as the agent that reports a problem for a task that fixes it. The author of the skill wrote the task texts and planted the wrong agents.

## Final version, all 49 tasks in one call

| Run | Real picks kept | Plainly wrong caught | Near misses, right agent named |
| --- | --- | --- | --- |
| Haiku, run 1 | 27 of 27 | 10 of 10 | 12 of 12 |
| Haiku, run 2 | 27 of 27 | 10 of 10 | 12 of 12 |
| Haiku, run 3 | 27 of 27 | 10 of 10 | 12 of 12 |
| Sonnet, run 1 | 27 of 27 | 9 of 10 | 11 of 12 |
| Sonnet, run 2 | 27 of 27 | 9 of 10 | 11 of 12 |

Run 3 used the packet and script as they are now. The other runs read earlier wordings of the packet, which did not list `general-purpose` for every task; their saved answers were scored again with the current script, which asks for quotes of three whole words. In both Sonnet runs `doc-updater` was kept for a quick start guide where `technical-writer` was expected, and one right answer was dropped for a quote of two words, which the packet they read still allowed. The packet held 58 agents and took about 42,000 tokens to read; the called agent's own start-up context comes on top.

`maker` was also followed on a made-up goal of five tasks: it ran the check by itself, and all five picks were kept.

## Tried and dropped

- **Blind pick, then a second call to compare.** It hid the assigned agent, as studies of other judging tasks advise. It flagged the same 22 planted errors as an agent that saw the pick, but answered "no good fit" for 5 of the 27 real picks where the assigned specialist was fine, and it needs a second call for every disagreement.
- **4,000 characters of each agent file.** 1,200 gave the same answers on the near misses with a third of the packet.
- **Shortlist of 5.** It left out the right agent for 1 of 12 near misses. With 8, none was left out.

## What it does not show

- Whether a suggested agent does the work better. No task was run again.
- How it does with real mistakes: the planted ones may be easier to see.
- How it does on another project or with other agents.
- That the assigned agent never sways the check. It did not here, with instructions that ask for evidence.
