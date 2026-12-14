"""Observed hourly output and inventory identity, one complete lab log at a time.

No changes to arrival times, policy, completion times or outcomes.
"""

from __future__ import annotations
from bisect import bisect_right
from collections import namedtuple, Counter
from pathlib import Path
from datetime import timedelta
import argparse
import csv
import hashlib
import io
import json
import zipfile

HERE = Path(__file__).resolve().parent
RAW = "68ef9d9c8b233975b4c0d7c0a365cb7c21068f95ab63bea8f31bfb8ab8b88bcb"
H = 3_600_000
T = H * 8
Q = 12
Job = namedtuple("Job", "shift index release_ms finish_ms ok operation_ms")
Win = namedtuple(
    "Win", "start_ms open_in releases available successes failures open_out"
)


def read_source(fname):
    import pyarrow.parquet as pq

    def table(z, n):
        return pq.ParquetFile(io.BytesIO(z.read(n))).read().to_pylist()

    def ms(dt, t0):
        diff = dt - t0
        assert diff.microseconds % 1000 == 0
        return diff // timedelta(milliseconds=1)

    assert hashlib.sha256(fname.read_bytes()).hexdigest() == RAW
    lists = {}
    counter = Counter()
    with zipfile.ZipFile(fname) as z:
        for f in sorted(x for x in z.namelist() if x.endswith("_jobs.parquet")):
            label = f.split("/")[-2]
            jobs = table(z, f)
            ops = table(z, f.replace("_jobs.", "_operations."))
            counter.update({"jobs": len(jobs), "ops": len(ops)})
            opmap = {o["id"]: o for o in ops}
            assert len(opmap) == len(ops) and len({j["id"] for j in jobs}) == len(jobs)
            zero = min(j["release_date"] for j in jobs if j["release_date"] is not None)
            kits = [
                j for j in jobs if json.loads(j["payload"])["job_type"] == "kit supply"
            ]
            results = []
            for ix, j in enumerate(sorted(kits, key=lambda j: j["release_date"]), 1):
                seq = [opmap[k] for k in json.loads(j["operations"])]
                assert len(seq) == 4 and all(o["job_id"] == j["id"] for o in seq)
                assert j["state"] == "COMPLETED"
                assert j["outcome"] in ("SUCCESS", "FAILURE")
                ok = int(j["outcome"] == "SUCCESS")
                assert ok == int(all(o["outcome"] == "SUCCESS" for o in seq))
                r = ms(j["release_date"], zero)
                t = ms(j["finish_time"], zero)
                u = ms(seq[-1]["finish_time"], zero)
                assert 0 <= r <= min(u, t)
                results.append(Job(label, ix, r, t, ok, u))
                counter["kits"] += 1
                counter["ok"] += ok
            lists[label] = results
    assert len(lists) == 9
    assert counter == dict(jobs=1382, ops=4815, kits=1038, ok=1030)
    return lists


class Series:
    def __init__(self, jobs, op=False):
        self.arr = sorted(j.release_ms for j in jobs)
        self.closed = sorted(j.operation_ms if op else j.finish_ms for j in jobs)
        self.good = sorted(j.operation_ms if op else j.finish_ms for j in jobs if j.ok)
        assert len(self.arr) == len(self.closed)

    def at(self, s, L=H):
        e = s + L
        n0, n1 = bisect_right(self.arr, s), bisect_right(self.arr, e)
        done0, done1 = bisect_right(self.closed, s), bisect_right(self.closed, e)
        c = bisect_right(self.good, e) - bisect_right(self.good, s)
        row = Win(s, n0 - done0, n1 - n0, n1 - done0, c, done1 - done0 - c, n1 - done1)
        assert min(row) >= 0
        assert (
            row.available
            == row.open_in + row.releases
            == row.successes + row.failures + row.open_out
        )
        return row

    def windows(self, length=H, end=T):
        last = end - length
        assert last >= 0
        pts = {0, last}
        for t in self.closed + self.arr:
            if 0 <= t <= last:
                pts.add(t)
            if 0 <= t - length <= last:
                pts.add(t - length)
        return [self.at(s, length) for s in sorted(pts)]


def threshold(series, q=Q):
    day = series.at(0, T)
    hours = [series.at(k * H) for k in range(8)]
    rolling = series.windows()
    fit = [w for w in rolling if w.available >= q]
    low = [w for w in hours if w.successes < q]
    under = [w for w in hours if w.available < q]
    jump = min(w.successes for w in rolling)
    worst = min(w.successes for w in hours)
    possible = min((w.successes for w in fit), default=None)
    full = int(day.successes >= 8 * q)
    fixed = int(worst >= q)
    strict = int(jump >= q)
    subset = None if possible is None else int(possible >= q)
    assert full >= fixed >= strict
    assert sum(r.successes for r in hours) == day.successes
    assert sum(r.failures for r in hours) == day.failures
    assert sum(r.releases for r in hours) == day.releases
    assert all(a.open_out == b.open_in for a, b in zip(hours, hours[1:]))
    return dict(
        q=q,
        mean_pass=full,
        fixed_pass=fixed,
        rolling_pass=strict,
        rolling_supply_pass=subset,
        fixed_under=len(low),
        fixed_supply_insufficient=len(under),
        missing=sum(q - w.successes for w in low),
        supply_bound=sum(q - w.available for w in under),
    )


def summarize(group, jobs, op=False):
    s = Series(jobs, op)
    result = s.at(0, T)
    exact = s.windows()
    hard = min(exact, key=lambda k: k.successes)
    example = next((k for k in exact if k.successes < Q <= k.available), None)
    fixed = [s.at(H * n) for n in range(8)]
    m = min(w.successes for w in fixed)
    offsets = {
        f"m{p}": min(s.at(t).successes for t in range(60000 * p, 7 * H + 1, H))
        for p in (15, 30, 45)
    }
    grid = min(s.at(t).successes for t in range(0, 7 * H + 1, 60000))
    assert m >= grid >= hard.successes
    extra = dict(
        worst_from_ms=hard.start_ms,
        worst_possible=hard.available,
        first_open_miss_ms=None if example is None else example.start_ms,
    )
    counts = threshold(s)
    return dict(
        shift=group,
        kits=len(jobs),
        successful=len(s.good),
        delivered=result.successes,
        failed=result.failures,
        unfinished=result.open_out,
        after_cut=sum(t > T for t in s.good),
        release_late=sum(t > T for t in s.arr),
        mean=result.successes / 8,
        min_fixed=m,
        min_rolling=hard.successes,
        min_rolling_grid=grid,
        **extra,
        **offsets,
        **counts,
    ), fixed


def save(folder, name, records):
    with (folder / (name + ".csv")).open("w", newline="") as f:
        d = csv.DictWriter(f, fieldnames=list(records[0]), lineterminator="\n")
        d.writeheader()
        d.writerows(records)


def run(fname, dest):
    data = read_source(fname)
    dest.mkdir(exist_ok=True, parents=True)
    save(dest, "requests", [x._asdict() for group in data.values() for x in group])
    all_sensitivity = {}
    for op, label in [(False, "job"), (True, "operation")]:
        shifts = []
        hours = []
        allcuts = []
        for group, jobs in data.items():
            export, records = summarize(group, jobs, op)
            shifts.append(export)
            hours.extend([dict(shift=group, **w._asdict()) for w in records])
        save(dest, "shifts-" + label, shifts)
        save(dest, "hours-" + label, hours)
        for q in range(1, 31):
            results = [threshold(Series(v, op), q) for v in data.values()]
            cols = {
                k: sum(r[k] for r in results if r[k] is not None)
                for k in results[0]
                if k != "q"
            }
            cols["rolling_supply_n"] = sum(
                r["rolling_supply_pass"] is not None for r in results
            )
            allcuts.append(dict(q=q, **cols))
        save(dest, "targets-" + label, allcuts)
        total = {
            k: sum(row[k] for row in shifts)
            for k in [
                "kits",
                "successful",
                "delivered",
                "failed",
                "unfinished",
                "after_cut",
                "release_late",
            ]
        }
        total.update(allcuts[Q - 1])
        total.update(
            {
                k: sum(row[k] >= Q for row in shifts)
                for k in ["m15", "m30", "m45", "min_rolling_grid"]
            }
        )
        total["different_exact_grid"] = sum(
            s["min_rolling_grid"] != s["min_rolling"] for s in shifts
        )
        total["both_pass_grid_but_miss_exact"] = sum(
            s["min_rolling_grid"] >= Q > s["min_rolling"] for s in shifts
        )
        all_sensitivity[label] = total
        print(label, total, flush=True)
    (dest / "study.json").write_text(json.dumps(all_sensitivity, indent=2) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive", type=Path)
    parser.add_argument("--out", type=Path, default=HERE / "data")
    opts = parser.parse_args()
    run(opts.archive, opts.out)
