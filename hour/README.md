# The Missing Hour

**[Slide the start time](https://tryu-ai.github.io/robot-queue-replay/hour/)** · [Check a CSV](https://tryu-ai.github.io/robot-queue-replay/hour/#own) · [中文](README.zh.md) · [All nine shifts](data/shifts-job.csv)

In an eight-hour lab shift, check the **next 60 minutes** at each full minute. All 421 checks see at least one successful kit request. Yet an entire hour passed without one.

[![Three equal windows with one, zero and one successful kit requests](cover.png)](https://tryu-ai.github.io/robot-queue-replay/hour/)

## Try it in a minute

1. Tap each of the three start times. The slider moves the start by one millisecond per arrow key. The length stays at 60 minutes.
2. Switch the target from 12 to 1. At 1, checking only on the minute lets one extra shift through. At 12, the grid and exact check classify the same shifts.
3. Download the July 30 AM CSV. In **Check a shift**, leave 8 hours and 12 per hour, then open that file. The report should show 109 successes, a fixed-hour low of 2, a minute-grid low of 1 and a rolling low of 0. Export the start ranges to see exactly where each count applies.

Each success counts in `(start, end]`. Time zero is the earliest recorded job release in that shift. In the example, the two adjacent successes are at `00:13:39.170` and `01:13:44.810`. The first is excluded if we start exactly on it. The next is still 5.640 seconds beyond the right edge. Only starts in `[00:13:39.170, 00:13:44.810)` give zero, about 0.0224% of the seven-hour start range.

At the first such start, 0 requests were open. Of 14 new kit requests, 1 failed and 13 were still open at the end. The archive contains 91 dispatch events and 270 cleaned state observations in that hour. State observations have gaps up to 189.990 seconds across the interval. These counts cannot establish downtime or continuous operation.

## Before agreeing to “per hour”

Specify the unit and what counts as complete. Agree on the shift clock, whether carryover counts, how to treat clock errors and breaks, which starts to test, and what to do if there is too little work. A shift average, every shift-aligned hour, and **every possible** rolling hour are three different promises.

| Illustrative successes per hour | Shift mean | Every fixed hour | Every rolling hour |
|---:|---:|---:|---:|
| 1 | 9/9 | 9/9 | 8/9 |
| 10 | 9/9 | 8/9 | 8/9 |
| 12 | 9/9 | 7/9 | 1/9 |
| 13 | 9/9 | 3/9 | 1/9 |
| 15 | 0/9 | 0/9 | 0/9 |

[All targets from 1 to 30](data/targets-job.csv) · [All 72 fixed hours](data/hours-job.csv) · [Recount at last operation end](data/targets-operation.csv)

Twelve is an illustration of one completed request per five minutes. At 12 the two deficient fixed hours had enough requests by count. Finishing them in time might still have been impossible. Job mix, release timing, earlier work and service delays matter.

## Use your own data privately

Use **Save offline** on the [live page](https://tryu-ai.github.io/robot-queue-replay/hour/), then open the saved HTML in a current browser. The single file includes code and examples. The calculation does not fetch data, upload input or store it in browser storage. External links and downloads are explicit. Only use de-identified records you are allowed to process. Exported reports include relative timings and operational counts.

Enter 1–24 whole hours and an integer target of 1–50,000 before opening a file. The downloadable two-hour example uses 3 per hour. Required format, with three illustrative rows:

```csv
release_s,close_s,result
-12,60,1
12.5,300,0
100,,open
```

- Use UTF-8, LF or CRLF, exactly this header, no extra fields, spaces, quotes, thousands separators, leading zero padding or scientific notation. Use decimal seconds relative to shift start with at most three decimal places. Maximum 50,000 data rows and 4 MiB.
- Include all distinct requests open at the start or released through shift end. A release at zero is opening inventory. Negative releases are allowed back to seven days. Exclude jobs already closed at zero.
- Use `1` for success and `0` for failure. Closure must be after zero and at or after release. Known closures up to seven days after shift end are allowed. Use `open` with a blank close time only for jobs known to remain open at shift end. Later closures do not count in that shift.
- Resolve missing and duplicate jobs, partial coverage, uncertain clocks and unknown outcomes first. Identical rows count separately. There is no automatic deduction for breaks or low demand. The tool cannot establish compliance, causation or supplier fault.

**Reading the exports.** The review CSV includes the shift, each fixed hour, the first slowest rolling hour and the first minimum on the one-minute grid. The shift target is the hourly target times hours. Opening backlog plus arrivals equals successes plus failures plus closing backlog. The `quantity_bound` is `max(0, target − available)` for that interval with the observed opening backlog. This grants instant success even to a last-moment arrival.

The ranges CSV partitions **start times**, in seconds. Each left endpoint is included. The right endpoint is included only where `right_inclusive=1`. Count a possible final singleton even though its duration is zero. For a one-hour shift there is only one legal start. Do not add shortfalls in overlapping windows.

## Audit

[Protocol](plan.md) · [Digest](plan.sha256) · [1,038 kit requests in integer milliseconds](data/requests.csv) · [Independent ledger checks](data/review.json)

The protocol was recorded locally after earlier studies of this source, without an independent timestamp. The short zero band emerged during the analysis. Exactness is relative to the recorded timestamps. Clock rounding can change the result. A success at `t` contributes at starts in `[t − 3600 s, t)`. Evaluate all changes in that count plus both extremes. The browser sorts integer milliseconds and counts with binary searches. Independent Python code also checks the ledger. Both scripts use assertions, so keep optimizations off.

From this directory with Python 3.10+ and Node.js 20+:

```sh
python3 review.py
python3 build.py --check
node --test tests/meter.cjs
```

Optional full replay using the original [KTH archive](https://datarepository.kth.se/records/vx0cq-w7h93) with PyArrow. These commands create a separate output folder.

```sh
python3 analyze.py MoRoOp_V_1_0_1.zip --out replay
python3 review.py MoRoOp_V_1_0_1.zip --data replay --write
diff -r data replay
```

For browser tests, use Playwright with the corresponding browser installed. Run `python3 tests/site.py` for Chromium or add `--engine firefox` or `--engine webkit`. Use `--channel chrome` for installed Chrome. The test serves only these HTML files over loopback, downloads them and disconnects the browser for the interactive checks. `python3 tests/cover.py` additionally needs Pillow and zxing-cpp. Rendering depends on installed fonts. The QR in each portrait points to the public example, regardless of any local data.

## Scope and credit

[Jan-Felix Klein, MoRoOp 1.0.1 (2026), KTH Data Repository](https://doi.org/10.71775/kth.vx0cq-w7h93) · [Dataset paper](https://arxiv.org/abs/2610.02428) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

One laboratory mobile robot, recorded navigation, generated requests and station delays. Only the nine available shifts are analyzed. We keep eight hours per shift, count kit deliveries, and leave time spent on charging and box refills in the clock. Of 1,038 kit requests, 1,030 eventually succeeded. Sixteen successes came after the cutoff, leaving 1,014 in scope. These shifts do not estimate performance across factories. See [NOTICE](NOTICE) for modifications and attribution. Software uses [Apache 2.0](../LICENSE).
