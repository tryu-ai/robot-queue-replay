# Who gets the time you save?

[Try the queue ↗](https://tryu-ai.github.io/robot-queue-replay/deadline/sequence/#en) · [中文版](https://tryu-ai.github.io/robot-queue-replay/deadline/sequence/#zh) · [Original deadline check](../STUDY.md) · [Local plan](plan.md)

Suppose the steps of every successful kit job took 20% less time. At fixed starts, **12** of 190 late successes would make their deadlines. When later kit jobs may start earlier, **24** would make it. With the same duration cuts and allowing support to move as well, **51** would. Which starts are fixed in the operation you care about?

These are three arithmetic scenarios on the same timeline. There is no evidence that any change could deliver the assumed speed or move those starts in a real plant. We cannot attribute lateness to any person or component. The exploratory question was written after the [first analysis](../STUDY.md) and before calculating the new cases. A local checksum has no trusted external timestamp.

## What to try

1. Leave the cut at 20% and look at the evening of 07/27, kit 70. With the release at 0 seconds its deadline is 286.22. The actual first step began at 249.89. It finished at 392.62, including the final log delay. In A the job still ends 78.418 seconds late. In B it gets 96.618 seconds of earlier start and finishes 18.2 seconds early.
2. Move the slider to zero. All three cases should reconstruct every observed time. Moving it to 50% yields 21, 50 and 80 extra jobs respectively. At 20%, try shortening just step 2. The counts are 2, 10 and 25. Different steps take different amounts of time. Equal cuts by percentage do not have equal cost.
3. Choose **Local CSV** then **Try 7 rows**. The invented example moves one, two or three more successes into reach. Download the example to see the schema. Only share invented data in public discussions.

## What moves

A single laboratory mobile robot performed 4,815 operations across nine published shifts. Of 1,382 jobs, 1,038 supplied kits, 319 refilled boxes and 25 involved charging. Navigation was real. Requests, deadlines and service delays at stations were generated. The baseline had 840 on-time successes, 190 late successes and eight failures. This analysis uses whole-job completion including the return. Timing records come from Jan-Felix Klein's [MoRoOp 1.0.1](https://doi.org/10.71775/kth.vx0cq-w7h93), adapted under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). [Attribution and changes](NOTICE) · [Data paper](https://arxiv.org/abs/2610.02428).

- **A · Anchored.** Fix each job's first operation start. Later steps inside it can move earlier.
- **B · Carry.** Let kit starts move earlier too. Keep the start of refilling and charging jobs fixed.
- **C · Flexible.** Let refilling and charging starts move as well. Their durations remain unchanged.

Retain the recorded order, outcomes, deadlines, full gaps between operations and any delay from the last step to recorded job finish. A readiness constraint can extend a gap. Across shifts, no time is carried over. Each new start is at least the latest of operation creation, job creation and release when present. The first start of a shift stays fixed. Only the duration of selected steps of successful kit jobs shrinks, including any modeled station time in those recorded intervals. A failed job or support activity can move when its start is free, without shortening it. A finish exactly at the deadline counts as on time.

This differs from cutting the entire duration from job start to job finish on the [first page](../index.html). Here steps are timed independently. Gaps and the final logging delay do not shrink. In this trace, the same kits gain at 20% and 50% with starts fixed under both definitions. The algorithms do not have to agree in general.

## Results and limits

| Shorter by | A | B | C | B gains from the 144 originally late at start | C gains from those 144 |
|---:|---:|---:|---:|---:|---:|
| 0% | 0 | 0 | 0 | 0 | 0 |
| 5% | 1 | 2 | 15 | 0 | 0 |
| 10% | 4 | 13 | 31 | 0 | 0 |
| **20%** | **12** | **24** | **51** | **0** | **8** |
| 30% | 16 | 35 | 67 | 3 | 24 |
| 50% | 21 | 50 | 80 | 15 | 37 |

The main B minus A difference at 20% was **12 of 190**, below our 19-job criterion for putting this comparison first. That editorial rule has no statistical meaning. B gained over A on six shifts. Three shifts tied for the largest contribution with three jobs each. Dropping any single shift left 9–12 extra jobs. Scenario C is a sensitivity check. All nine shifts are clustered on one robot, with no evidence that another facility would see the same numbers.

Check actual constraints before interpreting this. Job creation may itself be state-dependent. Full observed gaps can contain idle time as well as required waits. Refill or charging decisions, failure probabilities, priorities and later jobs might all respond to earlier completion. The calculations cannot establish feasibility, throughput in production, a safe schedule, commercial value or a staffing plan.

## Try a local batch

Use authorized, anonymized, finished activities on **one serial resource per group**. Load only numeric offsets and the two kind letters. No names, customer information, calendar dates or machine identifiers. Open [index.html](index.html) offline for isolation. The hosted page makes a normal request to load the site. The analysis has no analytics and no file upload. Saving or printing creates a local copy under your control.

```text
group,kind,ready_s,start_s,end_s,due_s,success
1,T,0,0,90,95,1
1,T,30,92,142,120,1
1,X,38,145,180,,
1,T,82,182,215,206,1
1,T,168,218,222,236,0
2,T,5,11,46,39,1
2,T,45,50,68,95,1
```

Each row is one whole activity. Every group (1–99) has its own common clock. T marks a target with an absolute due offset on that clock and binary success. X is support work and requires empty deadline and outcome cells. Ready is the first time work could start. Use the same zero for all columns within a group. Ready ≤ start < end. No overlap within a group. Gaps stay at least as long as originally recorded. If support work is missing, a gap can conceal it. Do not derive this input from job-relative times alone. Single-row targets have no internal steps and the entire successful duration is reduced. File limits are 30,000 activities, 3 MB, UTF-8, comma separated, no quotes, 0–604800 seconds with up to three decimals. Export contains totals by assumption only.

## Reproduce

With Python 3.11+ the bundled [normalized operations](operations.csv) suffice to regenerate [cuts](cuts.csv), [shift results](shifts.csv) and the offline page. Node tests exercise the slider, alternate steps and local parsing.

```sh
python3 replay.py
python3 build.py
node check.cjs
```

Optional checks need PyArrow, the original MoRoOp ZIP, Playwright and a browser. Keep the ZIP outside the project directory. Both extraction paths check the original hash. Run with assertions enabled.

```sh
python3 replay.py --archive /path/to/MoRoOp_V_1_0_1.zip
python3 verify.py /path/to/MoRoOp_V_1_0_1.zip
python3 build.py
python3 site.py --channel chrome
```

The Python replay projects each new finish in recorded order using hundredths of a millisecond. The independent SQL reconstruction starts with the original files and computes cumulative savings. Let P be cumulative duration saved. A time floor fixes how much earlier each step can start. The lost saving up to step i is the running maximum of zero and P before each step minus that step's allowed advance. Subtract that loss from P at i to get how much earlier it ends. The browser carries only the remaining savings forward. The checks compare all normalized rows and all aggregate cuts. Omit the channel option with Playwright's Chromium. All code is AI-assisted.
