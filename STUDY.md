# Six simulated lanes at 0.685 helpers of nominal demand

[Plan](plan.md) · [Plan digest](plan.sha256) · [200 primary runs](data/primary.csv) · [All 74 settings](data/results.json) · [Reproduce](README.md#reproduce)

A mean can fit within one person's time budget while requests still pile up. We illustrate this with measured control segments and hypothetical arrival times. One real deployment could have much less intervention, or much more. The result is a counterexample to deciding from an average alone.

## What was recorded

The [BodenAI RW-RL-HIL dataset](https://huggingface.co/datasets/BodenAI/RW-RL-HIL-Dataset/tree/9290f5a96dc91ea58256e81d9ce2dd9621890b51), derived from [RW-RL](https://huggingface.co/datasets/MINT-SJTU/RW-RL-Dataset), contains R1Lite household manipulation attempts. The normalized metadata describes a 15 Hz retained time grid. The source authors reconstructed contiguous runs of human control. We use those runs exclusively, including the last frame of each interval. Every tape in [the compact file](data/tapes.json) has a frame count followed by zero or more (start frame, frame count) pairs.

- 3,347 attempts over 9 tasks, including 279 without any marked control. An absence of control gives no success label.
- 4,440,155 retained frames, including 506,832 controlled frames across 6,408 runs. That is 11.4147% of retained time, about 9.39 hours of service out of 82.23 hours. No synchronized robot arrivals were observed.
- Input ranges, episode order, metadata checksums, frame totals and stated 15 Hz rate are verified by [prepare.py](src/prepare.py) and [input hashes](data/input-sha256.json). We did not inspect the original camera videos or redo the authors' annotation.

## What was assumed

The [analysis plan](plan.md) fixed the primary comparison after the source totals were known and before running the simulation. Its local hash has no external timestamp. Each seed shuffles all attempts and deals them round robin across parallel lanes. At a marked start the lane stops and requests one helper. Waiting shifts every subsequent event on that lane. Service takes the recorded control duration plus any chosen handoff. Between attempts on the same lane we can add a reset gap. Helpers are identical, always available, trained for all tasks and do one job at a time, first come first served. Lower lane index wins arrival ties.

Our nominal work estimate is lanes × total busy time ÷ total lane time before queuing. In the primary case it is 6 × 506,832 ÷ 4,440,155 ≈ 0.685. It is an average offered amount before waiting and finite-lane end effects. Actual utilization depends on the simulated schedule.

## Results

Each reported point is the median of 100 replay summaries. Brackets show the 5th and 95th nearest ranks across orderings. These are sensitivity ranges. They describe no population uncertainty. Each run uses the same 6,408 events.

| Six lanes with zero extra time | One helper | Two helpers |
|---|---:|---:|
| Wait strictly longer than 5 s | 27.33% [26.26, 28.34] | 1.40% [1.19, 1.73] |
| 95th percentile wait in seconds | 15.07 [14.33, 15.53] | 2.13 [1.80, 2.33] |
| Longest wait in seconds | 46.80 [38.33, 59.27] | 14.13 [11.73, 19.07] |
| Sum of all waits in hours | 6.45 [6.17, 6.66] | 0.49 [0.44, 0.53] |
| Batch elapsed hours | 15.13 [14.95, 15.34] | 14.14 [13.95, 14.36] |
| Extra elapsed time over unlimited help | 7.73% [7.26, 8.27] | 0.57% [0.48, 0.68] |

With one helper, all 100 replays had more than 5% of requests over five seconds. With two, none did. The median **paired** drop was 25.96 percentage points [24.78, 27.01]. Quantiles of paired differences need not equal differences of the marginal quantiles. In ordering 1 the counts were 1,772 versus 95. Five seconds is an example threshold with no operational or safety meaning.

## What changes the result?

| Six lanes, median fraction above five seconds | One | Two |
|---|---:|---:|
| No additional time | 27.33% | 1.40% |
| 2 s per handoff | 47.49% | 3.81% |
| 15 s between episodes | 22.10% | 1.00% |
| Both modifications | 38.57% | 2.73% |

Within individual tasks, under the original six-lane assumptions and one helper, medians range from 2.71% for scooping litter to 67.36% for wiping a table. The latter still has a 9.39% median with two helpers. The tasks also have different durations, control frequency and selection. The experiment does not rank task difficulty. The full grid includes 56 aggregate settings plus 18 individual-task settings. The remaining browser settings are exploratory.

## Use an honest cost denominator

In shuffle 1 total waiting falls by 325,312 ticks, or about 6.024 hours. A hypothetical extra spend of 600 currency units would break even at about 99.60 per independently costly hour of waiting. Elapsed time falls by only 50,270 ticks, or about 0.931 hours. If the only cost is tied to batch completion, use that smaller denominator. Never count both for the same loss. Payments for idle and busy time, shift overlap, training, supervision, setup and downtime must be established separately.

## Checks and exclusions

A Python discrete event replay uses two min-heaps. The browser implementation instead advances an alternating clock per lane and scans for the next request and earliest available helper. A [separate check](tests/cross.cjs) compares request counts, counts above threshold, p95, maximum delay, summed delay, busy time, unlimited baseline and elapsed time. All eight integer measures agreed across 7,400 scenarios in this version. This checks implementation consistency conditional on shared inputs and assumptions.

The fixed-arrivals CSV tab is a second model for independent requests. It has no feedback from waiting to future arrivals. A service-start timestamp already conditioned on queueing is a poor proxy for request time. The fictional burst example shows why. Common outages, attention outside marked control, network delays, training, real shift patterns, changes in success, intervention priority and new arrivals caused by errors are unobserved.

Related work includes [operator scheduling under uncertainty](https://uwspace.uwaterloo.ca/items/547465c2-e921-478d-bd47-9a1ed6e5df5e) and [Stocha's fleet simulation examples](https://stocha.ai/library/robot-fleets/index.html). Our contribution is a transparent reconstruction from public intervention intervals, plus a way to challenge the result with private, anonymous fixed-arrival inputs. There is no claim of a new queueing algorithm. [Credits and licenses](NOTICE).
