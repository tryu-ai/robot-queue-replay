# Does an extra row of robots finish more jobs?

Written before running the comparative scenarios, 14 December 2026 (Beijing). A local hash has no independent timestamp. The upstream examples explicitly discuss traffic jams in the larger example and chose two seeds. This is a planned robustness test in a known example, not a discovery that congestion exists.

## Question

For one simple aisle layout, does adding four robots to twelve give more completed jobs under the same offered work? Does the answer depend on how traffic is managed and how long we give the warehouse to finish a burst? Does the comparison survive changing initial positions?

## Frozen setup

Use [botsim 5aabf8c](https://github.com/radevgit/botsim/tree/5aabf8c7f05988377ea63d570b4e17370995e6c7), MIT by radevgit. Use warehouse_rush.toml with the original fixed layout, robot, disturbance, station, routing and step settings. Change seed, number of initial robots, traffic policy and demand timing. For the main configurations keep the prefix of the 16 initial poses, which makes the first 12 identical to warehouse.toml. Fleet size and the presence of robots in the next row vary together. This is one simulation of a job stream, not a field experiment or a forecast for any particular warehouse.

Run seeds 101–132 for the first set. Use seeds 201–232 as a second set, no tuning between sets. Each set has four arrival rates (100, 200, 300 and 400 jobs per hour) × two policies (baseline, traffic) × four fleet sizes (4, 8, 12 and 16). The rate applies for 900 simulated seconds. Then no work arrives for another 900 seconds. Generate 60-second summary periods, 0.05 s per tick. The original arrival stream is independent of fleet size and policy within a rate and seed. Check per-minute arrivals against an independent generator and check total job accounting. A completion recorded at exactly 900 s falls in the following minute. Arrival rates label a random process. Identical seeds at different rates do not imply identical job mixes.

## Comparison

Primary contrast in each set at 300 jobs/hour with the baseline policy is D = jobs done by the end of 1,800 seconds with 16 minus those done with 12. Include all runs. Report mean D, median D, win/tie/loss and the number of runs with all work complete. Count the fraction of job arrivals completed, pooled within a configuration, separately from the fraction of runs fully cleared. No numerical target represents buyer acceptance.

Use the cautious headline “adding four finished fewer on average in this test” only if both sets have mean D ≤ −2 and both have at least 17 strictly negative pairs out of 32. A positive result uses the same magnitude and count in the other direction. Otherwise use a neutral question. The threshold is a presentation rule, not a statistical test. Always show the comparison under the second policy, even if it goes the other way.

Secondary calculations include the work completed before 900 seconds, backlog after each minute, periods with no completions, counts of active waiting cycles that cross the simulator threshold, unresolved cycles and overlap flags. Use the simulator's labels. No inference about safety or causes. Show failure flags rather than silently removing runs. Compare all cell counts and matched outcomes, avoid using a single dramatic seed as the estimate. Preselect the first seed (101) for playing a trace. Distinguish this trace from the distribution.

## Challenge the result

With both sets at demand 300 under each policy, rerun the 12-robot fleet after dropping each other whole initial row from the 16. Match the other quantities. If practical, repeat both sizes at this load for both policies with disturbances turned off. Report each separately. Seed, policy, row selection, workload and window length are shared conditions, not independent warehouses.

This test does not cover other layouts, alternative traffic controllers, heterogeneous fleets, long shifts, availability constraints, charging or invoice data. Never extrapolate changes in simulated completions directly to hours, headcount, annual cash, acquisition prices or operational instructions.
