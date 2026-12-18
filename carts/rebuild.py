"""Check the arithmetic and make two *invented* sets of cart manifests.

Python 3.10+, standard library. No network access. The source publishes totals,
not a list of parts. See README.md for the screen, definitions and assumptions.
"""

from __future__ import annotations

import argparse
import csv
import json
from dataclasses import asdict, dataclass
from fractions import Fraction as F
from pathlib import Path


@dataclass(frozen=True)
class Period:
    total: int
    successes: int
    flagged: int
    sessions: int

    @property
    def passed(self) -> F:
        return F(self.successes, self.total)

    @property
    def rate(self) -> F:
        return F(self.flagged, self.total)

    def overlap(self) -> tuple[int, int]:
        """Bounds on successes also flagged (binary labels on the same rows)."""
        return (
            max(0, self.successes + self.flagged - self.total),
            min(self.successes, self.flagged),
        )


def ceil_ratio(a: int, b: int) -> int:
    return -(-a // b)


def candidates(n: int, displayed: int, scale: int) -> range:
    """Possible k with k/n rounding half up to displayed/scale; k is not capped."""
    start = ceil_ratio(n * (2 * displayed - 1), 2 * scale)
    stop = ceil_ratio(n * (2 * displayed + 1), 2 * scale)
    return range(max(0, start), stop)


def denominators(k: int, displayed: int, scale: int) -> range:
    """Possible positive n, with the same rule. Assumes a positive display."""
    if displayed <= 0:
        raise ValueError("Need a positive displayed ratio")
    return range(
        (2 * k * scale) // (2 * displayed + 1) + 1,
        (2 * k * scale) // (2 * displayed - 1) + 1,
    )


def current() -> list[Period]:
    return [
        Period(n, 219, flagged, 15)
        for n in denominators(219, 986, 1000)
        for flagged in candidates(n, 95, 1000)
    ]


def earlier(now: Period, rounded_first: bool = False) -> list[Period]:
    """Test two conventions for changes in percentage points.

    The prior rates must be >= 93% and <= 94% under either convention,
    so the total cannot exceed ceil(successes / 0.93).
    """
    out = []
    for wins in denominators(now.successes, 123, 100):
        for sessions in denominators(now.sessions, 1071, 1000):
            for n in range(wins, ceil_ratio(wins * 100, 93) + 1):
                # Nearest tenth of a percent, non-negative values only.
                def rounded(x: F) -> int:
                    return int(1000 * x + F(1, 2))

                def diff(a: F, b: F) -> int:
                    if rounded_first:
                        return rounded(a) - rounded(b)
                    return rounded(a - b) if a >= b else -rounded(b - a)

                if diff(now.passed, F(wins, n)) != 55:
                    continue
                for flagged in range(n + 1):
                    p = Period(n, wins, flagged, sessions)
                    if diff(p.rate, now.rate) == 104:
                        out.append(p)
    return out


def clean_bounds(sizes: list[int], bad: int, cap: int | None = None) -> tuple[int, int]:
    """All items known. 'bad' is the size of the UNION of failures and flags."""
    if not sizes or any(x < 1 or type(x) is not int for x in sizes):
        raise ValueError("Every batch needs a positive integer size")
    if cap is not None and (type(cap) is not int or cap < 1):
        raise ValueError("The optional cap must be a positive integer")
    if bad < 0 or type(bad) is not int:
        raise ValueError("Expected a non-negative integer")
    cells = sorted((min(x, cap) if cap else x for x in sizes), reverse=True)
    free_at_least = max(0, len(cells) - bad)
    for count, cell in enumerate(cells):
        if bad <= 0:
            return free_at_least, len(cells) - count
        bad -= cell
    if bad > 0:
        raise ValueError("The stated cap cannot accommodate all exceptions")
    return free_at_least, 0


# Chosen examples. These are NOT recovered jobs, orders or machine events.
# The last three carts have fourteen positions instead of fifteen.
SLOTS = [15] * 12 + [14] * 3
MISSES = {1: 6, 4: 8, 7: 5}
DISTRIBUTED = [2 if i in {2, 5, 8, 9, 10, 14} else 1 for i in range(1, 16)]
BUNCHED = [3] * 7 + [0] * 8


def positions(slots: int, i: int, count: int, miss: int | None) -> list[int]:
    # A simple permutation. It gives the two scenarios identical first flags.
    order = [(i * 3 + j * 11 + 1) % slots + 1 for j in range(slots)]
    if miss:
        order.remove(miss)
        order.insert(0, miss)
    return order[:count]


def case(sizes: list[int], marks: list[int], fails: dict[int, int]):
    for i, (n, k) in enumerate(zip(sizes, marks, strict=True), 1):
        miss = fails.get(i)
        if not (0 <= k <= n and (miss is None or (k > 0 and 1 <= miss <= n))):
            raise ValueError("infeasible example")
        flags = positions(n, i, k, miss)
        for j in range(1, n + 1):
            yield (f"C{i:02d}", j, int(miss != j), int(j in flags))


def writes(path: Path, header: list[str], rows) -> None:
    with path.open("x", encoding="utf-8", newline="") as file:
        w = csv.writer(file, lineterminator="\n")
        w.writerow(header)
        w.writerows(rows)


def make(path: Path):
    path.mkdir(exist_ok=False, parents=True)
    d = list(case(SLOTS, DISTRIBUTED, MISSES))
    b = list(case(SLOTS, BUNCHED, MISSES))
    prev = list(
        case([14] * 9 + [13] * 5, [3] * 12 + [2, 0], {i: 4 for i in range(1, 14)})
    )
    result = ["cart", "slot", "ok", "flag"]
    for name, rows in [("spread", d), ("together", b), ("previous", prev)]:
        writes(path / f"{name}.csv", result, rows)
    writes(path / "plan.csv", result[:2], (r[:2] for r in d))
    writes(path / "previous-plan.csv", result[:2], (r[:2] for r in prev))
    writes(path / "gap.csv", result, b[:-1])


def numbers() -> dict:
    (now,) = current()
    # Independent lower limits from 29.3 tasks per hour and 2.2 minutes per
    # completion, assuming decimal rounding to the nearest tenth.
    minimum_minutes = F(2925, 100) * F(215, 100)
    return {
        "same_pool_candidate": asdict(now),
        "successful_and_flagged": now.overlap(),
        "earlier_change_measured_before_rounding": [asdict(x) for x in earlier(now)],
        "earlier_change_measured_after_rounding": [
            asdict(x) for x in earlier(now, True)
        ],
        "complete_and_clear_if_all_three_failures_also_flagged": {
            str(cap): clean_bounds(SLOTS, 21, cap) for cap in [2, 3, None]
        },
        "no_common_serial_clock": {
            "minutes_per_hour_min": float(minimum_minutes),
            "even_if_only_successes_use_time": float(minimum_minutes * now.passed),
        },
    }


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "--examples",
        type=Path,
        metavar="NEW_DIRECTORY",
        help="Write synthetic CSV pairs into a new folder",
    )
    args = p.parse_args()
    print(json.dumps(numbers(), indent=2))
    if args.examples:
        make(args.examples)
