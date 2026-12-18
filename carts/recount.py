"""Count human control in the separate RW-RL-HIL study (CC BY 4.0, see NOTICE).

Read the repository's compact, pinned runs. No environment setup or network.
Use Python 3.10+. Optional --manifest DIR creates synthetic row keys, one per
constant-control segment. No outcome labels exist. All 'ok' cells stay unknown.
"""

from __future__ import annotations

import argparse
import csv
from dataclasses import dataclass
from fractions import Fraction as Ratio
from hashlib import sha256
from itertools import combinations
import json
from pathlib import Path

HASH = "51b3d88a63529be1799fd4ff857f804cb9fd5518e665239ef8475344a74db2e4"


@dataclass
class Tally:
    label: str
    n: int = 0
    touched: int = 0
    intervals: int = 0
    frames: int = 0
    human: int = 0
    sum_shares: Ratio = Ratio(0)

    @property
    def affected(self):
        return Ratio(self.touched, self.n)

    @property
    def seconds(self):
        return Ratio(self.human, 15 * self.n)

    @property
    def frequency(self):
        return Ratio(self.intervals, self.n)

    @property
    def share(self):
        return Ratio(self.human, self.frames)

    @property
    def equal(self):
        return self.sum_shares / self.n


def report(tapes, more=None):
    data = tapes.read_bytes()
    if sha256(data).hexdigest() != HASH:
        raise ValueError("Expected the unmodified data/tapes.json (binary LF)")
    d = json.loads(data)
    assert d["fps"] == 15
    tasks = []
    segments = []
    for i, t in enumerate(d["tasks"]):
        r = Tally(t["en"])
        for j, record in enumerate(t["tapes"]):
            size = record[0]
            spans = list(zip(record[1::2], record[2::2], strict=True))
            frames = sum(length for _, length in spans)
            r.n += 1
            r.touched += int(bool(spans))
            r.frames += size
            r.intervals += len(spans)
            r.human += frames
            r.sum_shares += Ratio(frames, size)

            cart = f"T{i + 1}E{j + 1:04}"
            prev = 0
            for start, length in spans:
                assert prev <= start < start + length <= size
                if start != prev:
                    segments.append([cart, prev, "?", 0])
                segments.append([cart, start, "?", 1])
                prev = start + length
            if prev < size:
                segments.append([cart, prev, "?", 0])
        tasks.append(r)
    assert [
        sum(getattr(t, k) for t in tasks)
        for k in ["n", "touched", "frames", "human", "intervals"]
    ] == [3347, 3068, 4440155, 506832, 6408]
    if more:
        more.mkdir(parents=True, exist_ok=False)
        for name, title, ncol in [
            ("plan", "cart,slot", 2),
            ("results", "cart,slot,ok,flag", 4),
        ]:
            with (more / f"{name}.csv").open("x", newline="", encoding="utf-8") as f:
                w = csv.writer(f, lineterminator="\n")
                w.writerow(title.split(","))
                w.writerows(s[:ncol] for s in segments)
    return tasks


def flips(tasks, metric):
    out = []
    for a, b in combinations(tasks, 2):
        if getattr(b, metric) < getattr(a, metric):
            a, b = b, a
        if getattr(a, metric) < getattr(b, metric) and a.affected > b.affected:
            out.append((a, b))
    return sorted(out, key=lambda x: x[1].affected - x[0].affected)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument(
        "tapes",
        nargs="?",
        type=Path,
        default=Path(__file__).resolve().parents[1] / "data/tapes.json",
    )
    p.add_argument("--manifest", type=Path)
    args = p.parse_args()
    tasks = report(args.tapes, args.manifest)
    print(
        "Activity           | attempts | marked | time share | attempt share | seconds per attempt"
    )
    for t in tasks:
        print(
            f"{t.label:<18} | {t.n:>8} | {t.touched:>6} | {float(t.share):>10.2%} | {float(t.affected):>13.2%} | {float(t.seconds):>10.2f}"
        )
    print("\nRelative to the share of attempts with recorded control, of 36 pairs:")
    for m in ("share", "seconds", "frequency", "equal"):
        pairs = flips(tasks, m)
        print(
            m,
            len(pairs),
            "opposite,",
            sum(
                getattr(a, m) == getattr(b, m) or a.affected == b.affected
                for a, b in combinations(tasks, 2)
            ),
            "tied on at least one axis",
        )
        if m == "share":
            for a, b in pairs:
                print(
                    f"  {a.label} vs {b.label} ({100 * float(a.affected - b.affected):+.2f} points in attempts)"
                )


if __name__ == "__main__":
    main()
