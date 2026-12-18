"""Use Decimal and enumeration independently of the rational interval code."""

from __future__ import annotations
from itertools import product, combinations_with_replacement
from pathlib import Path
import tempfile
import unittest
import csv
import collections
from decimal import Decimal as D, ROUND_HALF_UP, localcontext

from rebuild import (
    current,
    earlier,
    clean_bounds,
    candidates,
    denominators,
    make,
    numbers,
    Period,
    positions,
)


def round1(x):
    return x.quantize(D(".1"), rounding=ROUND_HALF_UP)


def part(k, n):
    return 100 * D(k) / n


def groups(path):
    by = collections.defaultdict(dict)
    with path.open(encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            a, b = int(row["ok"]), int(row["flag"])
            k = row["cart"], row["slot"]
            if k[1] in by[k[0]]:
                raise ValueError("repeated key")
            by[k[0]][k[1]] = (a, b)
    return by


class Check(unittest.TestCase):
    def test_current_front_to_back(self):
        # 15 invented sessions of 10–20 activities. Extend well past that.
        with localcontext() as ctx:
            ctx.prec = 32
            possible = [
                (n, e)
                for n in range(219, 8201)
                if round1(part(219, n)) == D("98.6")
                for e in range(n + 1)
                if round1(part(e, n)) == D("9.5")
            ]
        self.assertEqual([(222, 21)], possible)
        self.assertEqual([Period(222, 219, 21, 15)], current())
        self.assertEqual(current()[0].overlap(), (18, 21))

    def test_earlier_rate_is_a_conditional_exercise(self):
        with localcontext() as ctx:
            ctx.prec = 38
            a, b = part(219, 222), part(21, 222)
            sessions = [m for m in range(1, 16) if round1(part(15 - m, m)) == D("7.1")]
            hits = [
                s
                for s in range(1, 220)
                if part(219 - s, s).quantize(D("1"), rounding=ROUND_HALF_UP) == 23
            ]
            raw = []
            shown = []
            for s, m in product(hits, sessions):
                for n in range(s, 1001):
                    p = part(s, n)
                    d1 = round1(a - p) == D("5.5")
                    d2 = round1(a) - round1(p) == D("5.5")
                    if not (d1 or d2):
                        continue
                    for e in range(n + 1):
                        q = part(e, n)
                        x = Period(n, s, e, m)
                        if d1 and round1(q - b) == D("10.4"):
                            raw.append(x)
                        if d2 and round1(q) - round1(b) == D("10.4"):
                            shown.append(x)
        self.assertEqual(raw, [Period(191, 178, 38, 14)])
        self.assertEqual(shown, [])
        self.assertEqual(raw, earlier(current()[0]))
        self.assertEqual(shown, earlier(current()[0], True))

    def test_inclusive_low_exclusive_high(self):
        self.assertIn(9855, candidates(10000, 986, 1000))
        self.assertNotIn(9865, candidates(10000, 986, 1000))
        self.assertIn(10000, denominators(9855, 986, 1000))
        self.assertNotIn(10000, denominators(9865, 986, 1000))
        self.assertIn(0, candidates(20, 0, 1000))
        self.assertRaises(ValueError, denominators, 1, 0, 1000)

    def test_all_distributions_small(self):
        checked = 0
        for size in range(1, 6):
            for capacities in combinations_with_replacement(range(1, 5), size):
                for ceiling in (1, 2, 3, None):
                    possibilities = collections.defaultdict(set)
                    domains = [range(min(n, ceiling or n) + 1) for n in capacities]
                    for flags in product(*domains):
                        possibilities[sum(flags)].add(flags.count(0))
                    for nb, outcomes in possibilities.items():
                        expected = (min(outcomes), max(outcomes))
                        self.assertEqual(
                            clean_bounds(list(capacities), nb, ceiling), expected
                        )
                        checked += 1
                    self.assertRaises(
                        ValueError,
                        clean_bounds,
                        list(capacities),
                        max(possibilities) + 1,
                        ceiling,
                    )
        self.assertGreater(checked, 3000)

    def test_wrong_arguments(self):
        for args in [
            ([], 0),
            ([1, 0], 1),
            ([1], 2),
            ([1], 0, 0),
            ([1], -1),
            ([4], 1.1),
            ([True], 0),
        ]:
            self.assertRaises(ValueError, clean_bounds, *args)

    def test_kinds(self):
        self.assertEqual(clean_bounds([15] * 12 + [14] * 3, 21), (0, 13))
        self.assertEqual(clean_bounds([15] * 12 + [14] * 3, 21, 2), (0, 4))
        self.assertEqual(clean_bounds([15] * 12 + [14] * 3, 21, 3), (0, 8))
        self.assertEqual(clean_bounds([15] * 12 + [14] * 3, 24, 3), (0, 7))
        self.assertEqual(clean_bounds([14] * 9 + [13] * 5, 38, 3), (0, 1))

    def test_clocks(self):
        clock = numbers()["no_common_serial_clock"]
        self.assertGreater(clock["even_if_only_successes_use_time"], 62)
        self.assertEqual(clock["minutes_per_hour_min"], 62.8875)

    def test_positions_unique(self):
        for i in range(1, 16):
            for size in (13, 14, 15):
                self.assertEqual(
                    sorted(positions(size, i, size, 4)), list(range(1, size + 1))
                )

    def test_examples(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp) / "pair"
            make(root)
            self.assertRaises(FileExistsError, make, root)
            for item in root.iterdir():
                self.assertEqual(
                    item.read_bytes(),
                    (Path(__file__).parent / "examples" / item.name).read_bytes(),
                )
            for name, period, k in [
                ("spread", current()[0], 0),
                ("together", current()[0], 8),
                ("previous", earlier(current()[0])[0], 1),
            ]:
                rec = groups(root / (name + ".csv"))
                pts = [v for c in rec.values() for v in c.values()]
                self.assertEqual(
                    Period(
                        len(pts),
                        sum(ok for ok, f in pts),
                        sum(f for ok, f in pts),
                        len(rec),
                    ),
                    period,
                )
                self.assertTrue(all(10 <= len(c) <= 20 for c in rec.values()))
                self.assertLessEqual(
                    max(sum(f for ok, f in c.values()) for c in rec.values()), 3
                )
                self.assertTrue(all(ok or f for ok, f in pts))
                self.assertEqual(
                    sum(
                        all(ok and not f for ok, f in c.values()) for c in rec.values()
                    ),
                    k,
                )

            def same(name):
                return [
                    (a, b, ok)
                    for a, c in groups(root / (name + ".csv")).items()
                    for b, (ok, _) in c.items()
                ]

            self.assertEqual(same("spread"), same("together"))
            self.assertEqual(same("gap"), same("together")[:-1])


if __name__ == "__main__":
    unittest.main()
