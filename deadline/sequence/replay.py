"""Replay kit operations in recorded order under explicitly varied clock constraints.
Uses relative durations from Jan-Felix Klein, MoRoOp 1.0.1. See NOTICE.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
from collections import defaultdict
from datetime import timedelta
from itertools import groupby
from pathlib import Path
from zipfile import ZipFile

REGION = Path(__file__).resolve().parent
HASH = "68ef9d9c8b233975b4c0d7c0a365cb7c21068f95ab63bea8f31bfb8ab8b88bcb"
MODES = ("anchored", "carry", "flexible")
CUTS = (0, 5, 10, 20, 30, 50)
TYPES = {"kit supply": "K", "empty_box_refill": "R", "charging": "C"}
COLS = "shift job kind step kit success begin_ms duration_ms floor_ms deadline_ms release_ms tail_ms".split()


def extract(archive):
    import pyarrow.parquet as pq

    if hashlib.sha256(archive.read_bytes()).hexdigest() != HASH:
        raise ValueError("Expected MoRoOp 1.0.1")
    out = []
    with ZipFile(archive) as z:

        def rows(name):
            return pq.ParquetFile(io.BytesIO(z.read(name))).read().to_pylist()

        for f in sorted(n for n in z.namelist() if n.endswith("_jobs.parquet")):
            label = f.split("/")[1]
            jobs = {j["id"]: j for j in rows(f)}
            ops = sorted(
                rows(f.replace("_jobs.", "_operations.")), key=lambda k: k["start_time"]
            )
            t0 = min(
                [o["start_time"] for o in ops]
                + [j["created_at"] for j in jobs.values()]
                + [j["release_date"] for j in jobs.values() if j["release_date"]]
            )

            def ms(t):
                delta = t - t0
                assert delta.microseconds % 1000 == 0
                return delta // timedelta(milliseconds=1)

            releases = sorted(
                j["release_date"] for j in jobs.values() if j["release_date"]
            )
            assert len(set(releases)) == len(releases)
            seen = set()
            for seq, (jid, items) in enumerate(
                groupby(ops, key=lambda o: o["job_id"]), 1
            ):
                j = jobs[jid]
                assert jid not in seen
                seen.add(jid)
                items = list(items)
                assert [x["id"] for x in items] == json.loads(j["operations"])
                kind = TYPES[json.loads(j["payload"])["job_type"]]
                kit = kind == "K"
                assert kit == bool(j["release_date"]) == bool(j["due_date"])
                assert len(items) == dict(K=4, R=2, C=1)[kind]
                assert (
                    j["outcome"] in ("SUCCESS", "FAILURE") and j["state"] == "COMPLETED"
                )
                success = int(j["outcome"] == "SUCCESS")
                tail = ms(j["finish_time"]) - ms(items[-1]["finish_time"])
                if kit:
                    assert tail >= 0
                for step, op in enumerate(items, 1):
                    floor = max(
                        ms(op["created_at"]),
                        ms(j["created_at"]),
                        ms(j["release_date"]) if kit else 0,
                    )
                    begin = ms(op["start_time"])
                    duration = ms(op["finish_time"]) - begin
                    assert floor <= begin and duration > 0
                    out.append(
                        [
                            label,
                            seq,
                            kind,
                            step,
                            releases.index(j["release_date"]) + 1 if kit else 0,
                            success,
                            begin,
                            duration,
                            floor,
                            ms(j["due_date"]) if kit else 0,
                            ms(j["release_date"]) if kit else 0,
                            tail if kit else 0,
                        ]
                    )
            assert seen == set(jobs)
    assert len(out) == 4815
    with (REGION / "operations.csv").open("w") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerows([COLS, *out])


def data():
    with (REGION / "operations.csv").open() as f:
        raw = list(csv.reader(f))
    assert raw[0] == COLS
    result = defaultdict(list)
    for label, seq, kind, *rest in raw[1:]:
        result[label].append((int(seq), kind, *map(int, rest)))
    assert len(result) == 9 and sum(map(len, result.values())) == 4815
    return result


def replay(records, cut, mode, only=0):
    # Time is measured in hundredths of a millisecond.
    assert mode in MODES and type(cut) is int and 0 <= cut <= 100 and 0 <= only <= 4
    results = []
    for shift, rows in records.items():
        prev0 = prev1 = None
        for job, kind, step, kit, ok, start, dur, floor, due, release, lag in rows:
            fixed = step == 1 and (
                mode == "anchored" or (mode == "carry" and kind != "K")
            )
            begin = start * 100
            if prev0 is not None:
                gap = begin - prev0
                assert gap >= 0
                if not fixed:
                    begin = max(floor * 100, prev1 + gap)
                assert prev1 + gap <= begin
            assert floor * 100 <= begin <= start * 100
            shorten = cut if kind == "K" and ok and (not only or step == only) else 0
            end = begin + dur * (100 - shorten)
            prev0 = (start + dur) * 100
            prev1 = end
            assert end <= prev0 and (cut or begin == start * 100 and end == prev0)
            if kind != "K":
                continue
            if step == 1:
                first = start
                first_new = begin
            if step != 4:
                continue
            orig = prev0 + lag * 100
            new = end + lag * 100
            d = due * 100
            results.append(
                dict(
                    shift=shift,
                    kit=kit,
                    ok=ok,
                    late=bool(ok and orig > d),
                    late_start=bool(ok and first > due),
                    recovered=bool(ok and orig > d >= new),
                    slip=orig - d,
                    first=first * 100,
                    first_new=first_new,
                    delta=orig - new,
                    projected_slip=new - d,
                    release=release * 100,
                    due=d,
                )
            )
    return results


def stats(results):
    recovered = [r for r in results if r["recovered"]]
    return dict(
        n=len(results),
        late=sum(r["late"] for r in results),
        late_start=sum(r["late_start"] for r in results),
        gained=len(recovered),
        from_late_start=sum(r["late_start"] for r in recovered),
        ontime=sum(r["ok"] and r["projected_slip"] <= 0 for r in results),
        earlier=sum(r["first_new"] < r["first"] for r in results),
    )


def run():
    records = data()
    results = []
    for mode in MODES:
        before = None
        for cut, only in [*((c, 0) for c in CUTS), *((20, k) for k in range(1, 5))]:
            r = replay(records, cut, mode, only)
            if not only:
                if before:
                    assert all(x["delta"] >= y["delta"] for x, y in zip(r, before))
                before = r
            st = stats(r)
            assert (st["n"], st["late"], st["late_start"], st["ontime"]) == (
                1038,
                190,
                144,
                840 + st["gained"],
            )
            results.append(dict(mode=mode, cut=cut, step=only, **st))
    pairs = []
    for shift in records:
        x = {shift: records[shift]}
        a, c, f = [stats(replay(x, 20, m)) for m in MODES]
        pairs.append(
            dict(
                shift=shift,
                n=a["n"],
                late=a["late"],
                anchored=a["gained"],
                carry=c["gained"],
                flexible=f["gained"],
                extra=c["gained"] - a["gained"],
                carry_late_start=c["from_late_start"],
            )
        )
    for row in pairs:
        row["exclude_extra"] = sum(t["extra"] for t in pairs if t != row)
    for name, table in [("cuts", results), ("shifts", pairs)]:
        with (REGION / (name + ".csv")).open("w") as fp:
            w = csv.DictWriter(fp, fieldnames=list(table[0]), lineterminator="\n")
            w.writeheader()
            w.writerows(table)
    print("20% shorter successful kit operations")
    for r in results:
        if r["cut"] == 20 and not r["step"]:
            print(r)
    print("Shifts with extra on-time jobs", sum(x["extra"] > 0 for x in pairs))
    for row in pairs:
        print(row["shift"], row["extra"])
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--archive", type=Path, help="Original MoRoOp 1.0.1 ZIP for optional extraction"
    )
    a = parser.parse_args()
    if a.archive:
        extract(a.archive)
    run()
