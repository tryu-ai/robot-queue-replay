# What can still change once a job has started?

[Try the audit](https://tryu-ai.github.io/robot-queue-replay/deadline/#en) · [Source and commands](README.md) · [Timing data](data/kits.csv) · [Endpoint counts](data/summary.json) · [Start-time checks](data/timing.json)

On one laboratory mobile robot, **144 of the 190 kit jobs that succeeded late were already overdue at their recorded start**. This was an exploratory result. Our original question was how often the choice of finish line changes the count. It changed only 18 of 1,038 records. Both observations are worth keeping.

## What was measured

Jan-Felix Klein's [MoRoOp 1.0.1](https://doi.org/10.71775/kth.vx0cq-w7h93), KTH Data Repository, is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We selected kit requests, joined job, step and dispatch records, replaced IDs with within-shift row numbers, reduced timestamps to relative milliseconds and computed new summaries. [Credits and changes](NOTICE).

Klein and Jeong's [data paper](https://arxiv.org/abs/2610.02428) describes physical navigation in a laboratory. The requests, deadline offsets and processing delays at stations were generated. The authors released nine shifts on one robot over five days. They excluded a tenth shift after a generator error. There are no measured customer promises, costs, real packing times or receipts. No assistance rates from the separate intervention simulation enter this calculation.

The 1,382 released jobs include 319 empty-box refills, 25 charging jobs and 1,038 kit requests. The first two categories have no job deadline. Every kit request has a release, deadline, start, finish, terminal outcome and four ordered operations. Job IDs were matched to 4,815 operations across all types. The dependency objects agree with their predecessors. No two recorded operations overlap on this robot within a shift. No kit has a missing outcome or a reversed step time. Relative to eight hours after the first kit release in each shift, 10 kit deadlines and 16 kit finishes fall later. We retained them because the final records were available. This relative boundary is a check, independent of the lab's exact shift clock.

## Finish line, fixed before counting

We wrote a [plan](plan.md) after reading the schema, one example per table and the source paper. A [scope note](scope.md) added stricter checks after viewing outcome patterns but before counting deadlines. Local hashes record file versions without an outside timestamp. At most one operation failed in any kit job. Each step can have a failure even if a later step succeeds. The checks use the same kit denominator and the job deadline for each milestone. Equality counts as on time.

| Endpoint | No grace | 30 seconds | 60 seconds |
|---|---:|---:|---:|
| A. Successful third operation by deadline | 858 | 864 | 871 |
| B. Successful whole job by deadline | 840 | 849 | 858 |
| C. First three operations successful by end of assembly, before or at deadline | 858 | 864 | 871 |
| D. All operations successful, last warehouse step on time | 840 | 849 | 858 |

A and B were on time together in 840 cases. 18 met only A, 0 only B and 180 neither. The whole-job share is 80.92%, compared with 82.66% for A, a difference of 1.73 percentage points before rounding. Equal weighting of shifts gives 80.87% and 82.61%. Restricting to the 1,030 successful jobs gives 840 and 856. Two kit requests reached assembly successfully on time and failed during the return. The page uses C for the alternative endpoint. The third step represents the assembly station. Returning to the warehouse is the fourth. Physical acceptance is unobserved.

Across nine shifts, only **July 31 morning** crossed one of the four preset illustrative thresholds (80, 90, 95 and 99%) without grace. At 90%, C passes with 107/115 (93.04%) and B misses at 103/115 (89.57%). The pooled result would change a decision only when the target is strictly greater than 840/1,038 and at most 858/1,038. Every other target yields the same decision. There was a local difference despite a pooled effect under two percentage points. No threshold is proposed as an industry standard.

Job finish and final-operation finish times differ in 1,029 cases, with a median offset of 20 ms and a maximum of 26.23 seconds. No deadline classification changes between B and D for the three grace periods tested. Job and final-operation outcomes differ on six records, because an earlier operation also matters. Median time from the third step to job finish among successful jobs was 45.565 seconds (nearest-rank p90 of 49.68).

## Start times, an exploratory follow-up

We saw eight failures, 190 late successes and substantial between-shift differences. We then wrote a [second question](next.md). A successful job that ended strictly after its deadline was split by whether the logged start was already after that deadline.

| Shift label | Kits | On time | Failed | Succeeded late | Of these, late at start |
|---|---:|---:|---:|---:|---:|
| 07/27 morning | 115 | 109 | 0 | 6 | 6 |
| 07/27 evening | 115 | 96 | 1 | 18 | 13 |
| 07/28 morning | 116 | 94 | 0 | 22 | 15 |
| 07/28 evening | 116 | 88 | 0 | 28 | 20 |
| 07/29 morning | 116 | 116 | 0 | 0 | 0 |
| 07/29 evening | 116 | 95 | 1 | 20 | 14 |
| 07/30 morning | 114 | 45 | 2 | 67 | 57 |
| 07/31 morning | 115 | 103 | 3 | 9 | 4 |
| 07/31 evening | 115 | 94 | 1 | 20 | 15 |
| All | 1,038 | 840 | 8 | 190 | 144 |

- 144/190 = 75.8%. Omitting any one shift gives 70.7–77.3%. Omitting July 30 morning gives 87/123. With 60 seconds of grace, 129/172 successful late jobs are already late at start. For C with no grace, 144/174 late successes are late at the job start.
- We independently reconstructed each chain from operation times in SQLite, joined the first operation to its start event in 19,352 dispatch records, and compared every derived row. The job starts later than its first operation in 990 cases. At both 0 and 60 seconds of grace the job clock, first-operation clock and dispatch start event have identical before/after classifications for every kit. These records are linked parts of the same system.
- All eight failed jobs began within the time budget. Among the 46 successful jobs that began on time but ended late, each one's observed run would fit if moved to release. That ignores contention, so it cannot be used as a schedule.
- Time from release to start had median 1.08 seconds and p90 461.26 seconds. From job start to finish, the median was 162.425 seconds and p90 192.62 seconds. Actual waiting can include earlier jobs, charging, station waits, other constraints or logging. The optional overlap breakdown in [timing.json](data/timing.json) sums intersections of observed operations with individual pre-start waits. Several jobs can wait together. Those totals are request-time and cannot be charged as wall-clock time.

## Counterfactual on the page

A recorded success becomes on time under a hypothetical cut if

```text
start + (end − start) × (1 − cut / 100) ≤ deadline + grace
```

At 50%, 21 more jobs would fit. Holding each start and outcome fixed, even a 100% cut recovers at most 46, lifting the share from 840/1,038 to 886/1,038 (85.36%). This is a bound on this fixed-start calculation only. A real change to one job could change subsequent start times, errors, charging or workload. None of these are estimated. A late start cannot assign responsibility.

[Recount with Python](src/build.py), [independent SQL reconstruction](tests/audit.py) and [interactive calculation checks](tests/check.cjs) are included. The saved data are observational and clustered, with no estimate of generalization. Using the same definitions on a different completed batch would be more informative than adjusting a threshold to these nine shifts.

## Follow-up using the full timeline

[See the order-preserving replay](sequence/README.md). It includes every refill and charge. It lets later jobs consume a previous job's time savings only when their start constraints allow it. The first comparison at 20% did not meet the criterion for leading with that story, so the fixed-start page remains the main example.
