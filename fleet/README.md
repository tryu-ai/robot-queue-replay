# Four more robots. More jobs?

**[Run side by side](https://tryu-ai.github.io/robot-queue-replay/fleet/#en)** · [中文说明](README.zh.md) · [Single offline file](index.html) · [Results](runs.csv) · [Waiting experiment](waiting.csv)

[![Two fleets, one simulated warehouse, 36 jobs received after five minutes.](preview.png)](https://tryu-ai.github.io/robot-queue-replay/fleet/#en)

A proposal adds four robots. Give both fleets exactly the same incoming jobs, agree when to stop counting, and check the leftovers. This is an independent, AI-assisted experiment with the public [botsim warehouse example](https://github.com/radevgit/botsim/tree/5aabf8c7f05988377ea63d570b4e17370995e6c7). One virtual grid plus a variation with sidings. No site data or controls.

## A three-minute challenge

1. Switch Fleet size to **First come**, jump to 30 minutes. On the first stream 12 robots finish 4 jobs, 16 finish 9. Would you add the four?
2. Pick First come again under **Compare**. The first stream points the wrong way. Over 64 paired streams, the extra row finished fewer jobs in 46. Change the rule to **Ordered passage**. Which size wins the most batches? What if the cutoff moves to 15 minutes?
3. Before adding vehicles, ask where idle vehicles go. Compare waiting assignments on the **same** layout with spurs. Switch between C and D. Try First come for a counterexample.
4. Bring two proposals to the **Local CSV** section. Agree on thresholds before running the comparison. Download a short summary with assumptions or print it. Send only invented examples to public issue threads.

The controls below the animation are independent. The animation replays 12 selected simulations for seeds 101 and 301. The tables show 2,048 size trials and 1,920 waiting trials. A further 640 sensitivity trials are available in the raw tables and [summary](summary.json). The 4,608 trials share 416 distinct job streams. They are not independent warehouses.

## Results at the 300 jobs/hour setting

Orders arrive in the first 15 minutes. Another 15 minutes are available to finish. Each stream has a random count and sequence. No batch starts with work in progress. The original example already describes congestion. Our [local plan](plan.md) specified 12 vs 16 on First come at minute 30 in two blocks of 32. Its headline threshold was met in both. Local hashes have no independent timestamp. The default illustration also shows the second rule.

| Rule | Seeds | Mean difference at 15 min | At 30 min | More / tied / fewer at 30 min |
|---|---|---:|---:|---:|
| First come | 101–132 | −5.375 | −9.59375 | 12 / 0 / 20 |
| First come | 201–232 | −8.75 | −15.375 | 6 / 0 / 26 |
| Ordered passage | 101–132 | +0.375 | −3.4375 | 1 / 1 / 30 |
| Ordered passage | 201–232 | −0.65625 | −3.8125 | 0 / 1 / 31 |

All differences are 16 minus 12 in completed jobs per batch. Over both blocks Ordered passage averaged 67.70 completions with 12 and 64.08 with 16. Neither size finished the entire batch on any stream. The simulator reported no waiting cycles for either. Starting positions differ with size. Removing each of the other three initial rows for the smaller fleet gave mean differences of −3.58, −3.59, −3.61. Disabling disturbances for both gave −4.00. At 400/hour the same main contrast is much smaller, about −0.17 jobs by 30 minutes. Do not estimate the value of a real robot from this test.

## Does assigning idle waiting places help?

We wrote a [follow-up](followup.md) after the first results, then generated new orders. Compare original, 16 extra spurs without a waiting assignment (CSV value `unused`), and **the same spurs with an assignment**. The assignment can change routes, movement and later disturbances. Building extra floor space also has a cost outside this test.

| 12 robots, Ordered passage, 300/hour | Assigned minus unassigned at 15 min | At 30 min | Batches fully cleared at 30 min | More / tied / fewer |
|---|---:|---:|---:|---:|
| C · 301–332 | −1.125 | +5.3125 | 0 → 19 of 32 | 29 / 0 / 3 |
| D · 401–432 | −0.15625 | +5.8125 | 0 → 23 of 32 | 30 / 0 / 2 |

Under this rule, assigning the spurs reduced the gap between 12 and 16 at 30 minutes. It did not flip the sign of their average difference at this load. In block C with First come, 12 robots finished **5.03 fewer** after the assignment. See [all blocks](second.json), including the other loads in C. D only repeats 300/hour.

**An unassigned spur may be used.** Comparing the original with the unassigned layout changed per-minute completions in 34 of 640 pairs and final counts in 26. In a post-hoc check, [sampling every four seconds](visits.csv) found a vehicle outside the original aisle range in 37 unassigned runs, including all 34 with changed minute counts. We used y below −0.5 or above 40.5 m. This check may miss short visits. A visit need not explain the change. Do not assume that an added branch is an inert control.

## Compare two anonymized proposals

For an editable **one-page** comparison, use the [four-batch review](https://tryu-ai.github.io/robot-queue-replay/fleet/review.html#en) or save [review.html](review.html). It opens with the invented data below. It does not read entries from the replay. Change the counts and assumptions, check what fails, then print. This standalone source file includes a copy of [stats.js](stats.js).

Each UTF-8 row represents one matched batch with a common starting state, task list and cutoff. No starting backlog. Use integer counts. Up to 10,000 rows and 600,000 bytes per file. No IDs, timestamps or individual costs. Use only counts you have permission to process.

```csv
offered,reference,alternative,a_use_pct,b_use_pct,a_peak,b_peak
100,95,98,81,82,6,3
100,97,99,83,85,4,4
100,92,98,82,83,3,4
100,98,98,83,82,5,5
```

The fictional defaults require each batch to meet all three conditions. At least 95% done, utilization strictly below 85% and at most five jobs awaiting assignment at peak. A meets all three in two batches, B in three. The three-column version ends at `alternative`. A completion miss can still be counted. Every other batch stays open until evidence arrives. Agree on the denominator, sampling and definition of both utilization and queue first. The page cannot verify task matching, completion quality or a supplier's data.

At a fictional contribution of 10 per additional completion and 15 extra cost per batch, the illustration gives (393 − 382) × 10 / 4 − 15 = 12.50. Delayed jobs may still earn revenue. A failed threshold can matter more than a positive difference. Amounts use one currency and integer cents. A summary can reveal totals or assumptions, especially with one row. Check print headers for private file paths. Open the HTML offline for isolation. No page analytics or upload step. A hosted visit makes a standard request to GitHub Pages.

## Reproduce

Python 3.11+ standard library and a modern Node.js for the local checks. Run from this directory with Python assertions enabled.

```sh
python3 audit.py
python3 build.py
node check.cjs
```

The SQL audit recomputes differences and layout comparisons directly from the CSVs. The browser code is checked against 156 groups and 388 comparisons. Replay counters are checked at each minute boundary, pose bounds at 979,336 robot samples across 86,412 time steps. Optional UI checks use Playwright with Chromium. Supply `--channel chrome` for an installed Chrome.

```sh
python3 -m pip install playwright
python3 -m playwright install chromium
python3 site.py
python3 cover.py
```

To rebuild everything from public simulator sources on a Unix-like system, use a fresh work directory with Rust and Cargo. This rewrites the generated files locally. We ran with Rust 1.100.1. The checkout, build files and generated caches stay outside the project. Use separate fresh cache directories if the build changes.

```sh
work="$(mktemp -d)"
src="$work/botsim"
git clone https://github.com/radevgit/botsim.git "$src"
git -C "$src" checkout --detach 5aabf8c7f05988377ea63d570b4e17370995e6c7
(cd "$src" && cargo build --locked --release -p botsim)
python3 run.py "$src" "$work/runs" --workers 4
python3 study.py
python3 waiting.py "$src" "$work/wait" --workers 4
python3 second.py
python3 visits.py "$src" "$work/wait" "$work/check" --workers 4
python3 trace.py "$src" "$work/runs" "$work/check"
python3 trace.py "$src" "$work/wait" "$work/check" --follow
python3 audit.py --runs "$work/runs" --wait "$work/wait"
python3 build.py
node check.cjs
```

The workload hash comes from an independent Python implementation of the pinned job generator. The simulator reports per-minute arrivals, which are checked against it. Full per-job hashes are not reported by the engine. Simulated steps last 0.05 s. A job finished exactly at 900 s is counted in the next interval. `waiting` is the unassigned queue at the end. `active` is assigned and still in progress. `stall_minutes` counts the longest sequence of no completions with backlog. `open_cycles` uses the simulator's unresolved flags. These labels do not evaluate equipment safety.

The 12 replay files are stored as records in [replay.json](replay.json) and [siding.json](siding.json). Re-runs with finer output are checked against all 30 periods. The binary data store a 32-bit little-endian value per robot at 0.25 s intervals. Bits 0–10 store (x + 8) × 20, 11–20 store (y + 8) × 16, 21–28 store the heading at 256 units per turn and 29–31 store the display state. Glyphs are enlarged and poses interpolated. Compression may differ across environments. Per-record hashes refer to the uncompressed bytes.

New software under [Apache 2.0](../LICENSE). The [upstream MIT license](LICENSE-botsim) and [attribution](NOTICE) cover the source scenario and simulator. No affiliation or endorsement. A toy grid cannot resolve site capacity, safety, pricing, service guarantees, charging, repairs or shift coverage.
