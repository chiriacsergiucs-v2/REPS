# Task 317: status note (stays partly done)

2026-12-30: no code change. AC2 stays open: Question 820 gives carbohydrate factors per day type, constant protein and
fat as the balance, all as day targets. It gives no rule that turns a day target into a recipe serving size
(`packages/domain-food/src/model/plan-generator.ts`: the plan names a recipe per meal and no quantity). Scaling a whole
portion by the carbohydrate factor would also scale protein, which the answer keeps constant.
AC3, AC4 and AC5 hold by reading the source; no test was run.

Owner question: which rule gives the serving size of each recipe from the day target (what is matched, how it is split
between meals, rounding and limits)? Or is AC2 met by the day targets alone?
