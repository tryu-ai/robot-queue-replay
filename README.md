# One operator, six robots?

**[Run the replay ↗](https://tryu-ai.github.io/robot-queue-replay/#en)** · [中文版](README.zh.md) · [Research note](STUDY.md) · [Offline HTML](index.html)

Average demand fits on paper. What happens when six lanes need help at the same time? Compare one helper with two, or test your own anonymous arrival and service times. No account, install, cloud inference or upload.

[![One versus two helpers across six simulated work lanes. Recorded interventions, hypothetical timing.](preview.png)](https://tryu-ai.github.io/robot-queue-replay/#en)

**[219 parts in place. How many clean carts?](https://tryu-ai.github.io/robot-queue-replay/carts/)** Move a tag from one cart to another. Twelve carts still have every part in place. What changes at the inspection desk? [Check a pair of CSVs](https://tryu-ai.github.io/robot-queue-replay/carts/#files) · [Where the numbers come from](carts/README.md)

**[Can a check every minute miss a whole hour?](https://tryu-ai.github.io/robot-queue-replay/hour/)** All 421 checks on the minute see a successful close in one lab shift. Slide the start and an entire hour has none. Compare a shift mean, fixed hours and rolling windows on a three-column CSV offline. [Data and replay](hour/README.md).

**[Did the job miss its deadline before it started? →](https://tryu-ai.github.io/robot-queue-replay/deadline/#en)** In a separate lab study, one AMR finished 99.2% of 1,038 kit requests successfully, yet only 80.9% were on time. Try shorter runs at fixed starts or switch the finish line. [Data, caveats and offline CSV tool](deadline/README.md).

**[What if the next job can start earlier too?](https://tryu-ai.github.io/robot-queue-replay/deadline/sequence/#en)** Keep all 4,815 operations in order. With 20% shorter steps in successful kit jobs, fixing starts recovers 12 deadlines. Letting later kit jobs move recovers 24. Both figures depend on the assumptions of this lab replay.

**[Four more robots. More jobs?](https://tryu-ai.github.io/robot-queue-replay/fleet/#en)** Replay the same rush with 12 and 16 vehicles. A single example favors 16 under the first-come rule. The larger fleet finishes behind in 46 of 64 matched simulations. Change the rule, the clock or where idle vehicles wait. [4,608 simulations and a local proposal comparison](fleet/README.md).

## Try it in a minute

1. Keep the 6 simulated lanes. In the first shuffle, 1,772 of 6,408 requests wait more than 5 seconds with one helper. With two helpers, 95 do. Compare mean demand with actual waiting.
2. Set handoff time to 2 seconds. Keep a fixed task or change the shuffle. Open the total wait and break-even views. Elapsed time and the sum of individual delays answer different questions.
3. Click **Burst vs even**. Same seven requests. Same arrival span. Change only their spacing. Then try the **Local CSV** tab with two numeric columns.

The headline reports medians over 100 shuffles. The controls show a single order. All robot lanes and arrival clocks are simulated. The recorded episodes come from a dataset selected for human intervention. They cannot estimate an operational ratio for any fleet or define a safe service threshold.

## Your own data stays on the device

Save [index.html](index.html) with GitHub’s download button, disconnect if desired, and open it in a recent browser. Or open the [Chinese version](https://tryu-ai.github.io/robot-queue-replay/#zh). No libraries, analytics or scripts are loaded remotely. Links open on request. Online hosting still receives ordinary page requests. Use fictional or authorized, anonymous timing data only. Keep private logs and records off public issues.

```csv
arrival_s,service_s
0,6
0,6
0,6
30,6
30,6
30,6
60,6
```

- The first field is arrival time relative to a common start. The second is service duration **excluding** queue time and any additional handoff specified in the UI. Use seconds, up to 3 decimal places. No timestamps, identifiers, formulas, units, quotes or extra columns. Limit 50,000 rows and 2 MB per file. Arrival up to 31 days. Positive service up to 24 hours per request.
- Arrivals are sorted. Ties follow input order. The first arrival becomes time zero. The fixed-arrival model holds other requests in place when staffing changes. Robot lanes instead pause and shift their subsequent requests. For extreme totals above the exact clock range, use smaller independent samples.
- Export produces two aggregate rows, excluding source records, filenames and private cost assumptions. Clear, reset or switch data modes to discard inputs. Inspect exports before sharing. Even aggregates may be private.

## Reproduce

From a clean checkout, Python 3.10+ and Node.js 20+ suffice for the analysis. The supplied JSON lets you work offline. The optional first command downloads 18 public metadata files and checks their hashes.

```sh
python3 src/prepare.py .data --fetch
python3 src/replay.py --raw scenarios.csv
node tests/cross.cjs scenarios.csv
python3 src/build.py
```

For a quick independent check use `node tests/cross.cjs` on the bundled 200 primary cases. Optional browser checks use Python Playwright with Chrome and `python3 tests/site.py`. See the [plan](plan.md), [full results](data/results.json) and [two-language UI source](ui/).

## Feedback

What changed the conclusion in your example? A public source, synthetic CSV or correction with the options and ordering is useful. Do not share private logs or identifiers. Independent research with AI assistance. Original software under [Apache 2.0](LICENSE). Adapted timings and derived results under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), credited to [BodenAI](https://huggingface.co/datasets/BodenAI/RW-RL-HIL-Dataset) and the [RW-RL team](https://huggingface.co/datasets/MINT-SJTU/RW-RL-Dataset). See [NOTICE](NOTICE) for authors and changes.
