# Fifteen Carts

**[Move a tag](https://tryu-ai.github.io/robot-queue-replay/carts/)** · [Check two CSV files](https://tryu-ai.github.io/robot-queue-replay/carts/#files) · [中文](README.zh.md)

A crew places 219 of 222 parts correctly. Three slots miss. Another 18 have a flag but end up correct. How many whole carts went through without a hitch?

Try moving one orange tag from C03 to C01. C03 is now clear. C01 still needs attention. Keep going, with a maximum of three marks per cart, and see how many clear carts you can get. The three misses stay put.

[![Two invented arrangements of the same marks, with zero and eight clean carts.](cover.png)](https://tryu-ai.github.io/robot-queue-replay/carts/)

Both layouts have twelve carts with every part correct. In one arrangement every cart has a flag. In the other, eight have none. You can [start at eight](https://tryu-ai.github.io/robot-queue-replay/carts/#c=333333300000000), print the board as a one-page exercise, or pass a layout to someone else. The link contains fifteen counts from the puzzle.

## Four numbers from the Atlas factory trial

In [Actions and Agents for Long-Horizon Work](https://bostondynamics.com/blog/actions-and-agents-for-long-horizon-work), Boston Dynamics describes a week testing Atlas in a setting replicating factory conditions at Hyundai’s Georgia plant. The [screen for October 14–15, 2026](https://bostondynamics.com/wp-content/uploads/2026/12/image-49ca0ea6-1024x681.png) shows 219 task successes, a 98.6% success rate, a 9.5% exception rate and 15 completed sessions.

Assume both rates count distinct tasks in one pool, each task counts at most once in each rate, and both percentages round to one decimal place. The only integer fit is **222 tasks and 21 flagged tasks**. With only three misses, at least 18 successes must be flagged. The intersection could be as high as 21.

We invented the placements, made a session one cart and a task one slot, put the three misses among the flags and set the three-mark limit. These examples show how much the grouping can matter. The screen doesn’t say which carts, if any, were clear. The report also gives 9.5% for interventions, roughly one every 20 minutes or one per full dolly on average. The screen doesn’t tell us if each exception was a call for help.

## How to check a real batch

Start with the planned positions. Compare them with the final state of each position. Keep the flags from the whole process, including those resolved before completion. Use a distinct cart code **per trip**. Counting just the final log can hide a missing line or even a whole cart.

- Save [index.html](index.html) and open it in a browser. No server, libraries, model, analytics or account. Look under **Check a manifest**. The file comparison runs on this device. A normal page request reaches the host when you open the online version.
- Try [the plan](examples/plan.csv) with [all results](examples/together.csv). Then try [one row missing](examples/gap.csv). The last cart goes from clean to unknown. The review export names the missing position as `C15,14`.
- For real use, prepare the two tables below with anonymous codes. A slot omitted from both tables cannot be detected. If the source emits retries, combine them into a single result per position before use. Preserve any earlier flags.

| File | Header | Rules |
|---|---|---|
| Plan | `cart,slot` | One row for each expected position, including any that never ran. |
| Results | `cart,slot,ok,flag` | At most one per planned pair. `ok` means correct at the end. `flag` means an exception occurred at any point. Each takes `1`, `0` or an unknown value (`?` or empty). |

**Clean** requires every planned slot to have `ok=1,flag=0`. **Review** means at least one known miss or flag, even with other fields missing. **Unknown** covers all remaining cases. The incomplete count is separate and can overlap review. This rule describes process quality. A recovered flag may be perfectly acceptable for delivery.

UTF-8 comma-separated text with the exact headers above. Up to 100,000 data rows and 8 MiB per file. IDs are case-sensitive, 1–64 letters or ASCII digits, allowing dots, colons, underscores and hyphens after the first character. No spaces or multiline fields. Preserve leading zeros in your spreadsheet. Simple double-quoted fields and a leading byte order mark are accepted. Duplicate keys and results outside the plan stop the check. The three-flag limit applies only to the puzzle. Exports retain input codes.

### Command line

With Node.js 20 or later, from this folder, no packages required.

```sh
node check.cjs examples/plan.csv examples/together.csv
node check.cjs examples/plan.csv examples/gap.csv --review
node check.cjs examples/plan.csv examples/spread.csv --carts
```

Exit codes are `0` for every cart clear, `1` when at least one cart requires review or is unknown, and `2` for invalid input. The three sample commands therefore return 1. The default report has counts only.

## Could that change a trend?

Suppose the prior period had 14 carts, 191 slots, 178 successes and 38 flags, including all 13 misses. Give twelve carts three flags each, one cart two, the last none. That leaves **one clean cart**. With the better part-level figures above we could end up with zero clean carts or eight. The two examples even keep the same three misses in exactly the same places.

The prior counts are one conditional reconstruction from the screen’s changes in successes (+23%), sessions (+7.1%), task success (+5.5 points) and exceptions (−10.4 points). This requires calculating changes on unrounded rates before rounding for display. Subtract the already rounded percentages and it no longer fits. [Previous plan](examples/previous-plan.csv) · [Illustrative results](examples/previous.csv)

Without a cap, 21 marked slots can fit on two carts of fifteen slots. If all misses are among the flags and we can place them freely, anywhere from 0 to 13 of the 15 carts can be clear. With a three-mark cap the same upper bound becomes eight. With a cap of two it becomes four. For arbitrary capacities, fill larger carts first to minimize the number touched. To touch as many carts as possible, give each a single mark before adding a second.

The screen’s 29.3 tasks per hour and 2.2 minutes per completion cannot simply be multiplied to draw a serial timeline. Even at both lower rounding limits the product is 62.8875 minutes per hour. Using the inferred success share as a multiplier still leaves more than 62 minutes. To size a crew, first establish which clocks and populations are comparable. Ask for the time of each request, response and release, plus any monitoring time between requests.

## What happens with actual grouping?

[The human control study](CONTROL.md) recounts 3,347 recorded household attempts from another robot. The share of frames under human control and the share of attempts with any human control order 13 pairs of tasks in opposite directions. In 13 pairs the order agrees, and 10 pairs tie. These real records are separate from the cart puzzle.

## Reproduce

```sh
python3 rebuild.py
python3 rebuild.py --examples new-folder
python3 -m unittest test_rebuild
node --test test.cjs
python3 build.py
```

Python 3.10 or later, standard library. [rebuild.py](rebuild.py) uses rational intervals. An independent decimal search and exhaustive small allocations are in [test_rebuild.py](test_rebuild.py). [build.py](build.py) writes both standalone pages. [covers.py](covers.py) uses Playwright and Chromium for optional screenshots. Code under [Apache 2.0](https://github.com/tryu-ai/robot-queue-replay/blob/main/LICENSE). [Sources and credits](NOTICE).
