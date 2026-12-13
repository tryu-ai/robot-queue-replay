# Where does the delivery end?

Local analysis plan · Beijing 2026-12-14. The source documentation, sample sizes in the data paper, column names and a first row per table were inspected before writing this. No job counts by result or deadline tested yet. The SHA-256 digest is a local change check without external timestamp.

## One decision

A logistics operator and integrator must agree on the end of a kit request before they evaluate it. A kit may be needed at the assembly station. The robot also has to complete the trip back to the warehouse. Can the same recorded jobs yield different on-time results if those two milestones are confused?

Use [MoRoOp 1.0.1](https://doi.org/10.71775/kth.vx0cq-w7h93), Jan-Felix Klein, CC BY 4.0. The [paper](https://arxiv.org/abs/2610.02428) gives the order of four operations. It describes real AMR navigation in a lab with generated kit requests, due dates and station processing delays. No external customers or contract outcomes are observed. The third operation is a hypothetical service milestone. It provides no evidence of real physical receipt.

## Primary comparison

Pool all kit supply jobs with a due date, across all nine published shifts. Do not include recharge or box-refill work as customer demand. Use the same denominator for both counts. Join on shift and IDs. Reconcile each kit's four operations, goals, ordered identifiers and dependencies with the jobs table. Stop and document any exceptions in a separate note before choosing a mapping if these do not agree. No filling in missing service times using later logs.

- A. Evidence that the assembly operation finished successfully by the stated job due date.
- B. Evidence that the whole job finished successfully by that same date.
- Count on-time ties as on-time. Report paired counts for both, only A, only B and neither, then the difference in fractions in percentage points. Keep failures and records without a confirmed successful finish in the denominator. Report separately any missing times, time ordering conflicts, nonfinal statuses and end-of-shift censoring. Confirm whether the last warehouse operation has the same outcome and timestamp as the whole job.
- Report each shift separately and give them equal weight as a sensitivity check. Count late-but-successful jobs separately from failures. Compare the alternative restricted to jobs with successful recorded completion. Recheck using 30 s and 60 s of additional grace for both milestones. Check thresholds from 0 to 100% on the same sample, explicitly including 80%, 90%, 95%, and 99%. A flip at just one conveniently chosen threshold is insufficient. Do not imply those thresholds are contractual or standard.
- Diagnostic only. Split release-to-end duration into waiting before start and elapsed execution. Report medians and p90s for complete, ordered times. For successful jobs check the time from A to B. Show examples where both meanings change a decision, counting an entire kit only once. Retain no robot identifiers or coordinates in the output.

## Disproof

If the paired difference has magnitude under 2 percentage points and no shift crosses any of those four thresholds with both definitions available, record limited effect in this case. A large difference justifies explicit definition of the end event. It does not establish demand for software or an error by the data authors. Use separate code paths for a second count. Keep a null result. No live operational recommendations.
