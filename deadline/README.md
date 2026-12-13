# Late before the first move?

**[Explore the data](https://tryu-ai.github.io/robot-queue-replay/deadline/#en)** · [中文互动版](https://tryu-ai.github.io/robot-queue-replay/deadline/#zh) · [Analysis](STUDY.md) · [Up to the queue simulator](../README.md)

[![In a single lab deployment, 144 of 190 late successes started after the job deadline.](preview.png)](https://tryu-ai.github.io/robot-queue-replay/deadline/#en)

One robot succeeded on 1,030 of 1,038 kit requests. Only 840 were on time. How much can a shorter run change if the job has already missed its deadline when it starts?

1. Move the execution reduction to 100%. **144 of the 190** late successes would still be late with fixed starts. Earlier completion of preceding jobs could also change later starts. This illustration holds that effect out.
2. Pick **07/31 morning** with no grace. Switch from whole job to assembly. At a hypothetical 90% target, the conclusion flips. Try the other eight shifts, where the same cut does not flip that verdict.
3. For a local trial, open [index.html](index.html) in a browser. Use **Try local CSV** and download the fictional example first. Files are processed in memory. No build, sign-up, network access or tracking scripts. Visiting the hosted site involves a normal web request. For isolation, keep the page offline.

For the public example the deadlines, arrivals and station processing delays were generated in software. Navigation was performed by one real AMR in a lab. Finishing at the third station is a hypothetical service milestone. The data does not show physical receipt, production rates or a commercial contract. See [credits and license](NOTICE).

## What if a faster job frees the next one?

[Replay all operations in sequence](https://tryu-ai.github.io/robot-queue-replay/deadline/sequence/#en) · [中文](https://tryu-ai.github.io/robot-queue-replay/deadline/sequence/#zh) · [Assumptions, method and sources](sequence/README.md)

This additional analysis keeps the original order and varies which starts can move. The two tools require different CSVs. This page uses each request's own zero. The sequence view needs one common zero per group, the support work and a single resource without overlap. No file passes between the two.

## Bring a closed batch

Use authorized, anonymous durations. No customer names, operator IDs, coordinates, wall-clock dates, robot IDs or business records are needed. Each row is one request. Zero is the moment that request was released. The columns are numeric. The full five-field example is valid on its own.

```csv
group,budget_s,start_s,end_s,success
1,180,10,150,1
1,180,75,200,1
1,180,230,350,1
1,180,25,204,0
```

For a second finish line, add `handoff_s,handoff_success` after the five fields. Example row `1,180,75,200,1,167,1`. Use the same origin. The milestone time must be between start and termination. Define success at each endpoint before inspecting results. Failed jobs need their termination times. If times or outcomes are unknown, measure those gaps first. This version assumes complete rows and does not model censoring.

- Group is an anonymous integer from 1 through 99. All times are unsigned seconds up to 604800, with at most three fractional digits, using a decimal point. Success flags are 0 or 1.
- UTF-8, comma separated, unquoted. At most 3 MB and 50,000 rows. A malformed import clears the old local result. Switching back to lab data or reloading clears the local table.
- Export includes counts and settings only. Group 0 is the subtotal for the selected filter. With one group selected, do not sum the subtotal and its group again. Check sharing permissions even for aggregate numbers.

## Reproduce

Use Python 3.11 or newer. Extraction and SQL cross-check were run with PyArrow 26.0.1. Building the page requires only Python's standard library and the bundled numerical CSV. JavaScript tests use Node. The optional browser checks use Python Playwright and a local Chromium or Chrome installation.

Download `MoRoOp_V_1_0_1.zip` from [KTH](https://datarepository.kth.se/records/vx0cq-w7h93), keeping the archive outside the source directory. The input SHA-256 is checked before any table is read. From this directory run

```sh
python3 src/build.py /path/to/MoRoOp_V_1_0_1.zip
python3 tests/audit.py /path/to/MoRoOp_V_1_0_1.zip
python3 src/page.py
node tests/check.cjs
python3 tests/site.py --channel chrome
```

If using Playwright's Chromium, omit the channel option. The preview can be regenerated with `python3 src/cover.py` using a local Chrome browser. The three plan files have SHA-256 companions for local change checks. See [method and caveats](STUDY.md).

Feedback that would help most is an alternative public example where the recorded start means something else. Please use public references or invented rows only.
