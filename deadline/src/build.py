"""Extract relative job times from Jan-Felix Klein's MoRoOp 1.0.1.
Source CC BY 4.0. No external code or robot signals are executed.
"""

from datetime import timedelta
from pathlib import Path
from zipfile import ZipFile
import argparse
import csv
import hashlib
import io
import json
import statistics as stats
from collections import Counter, defaultdict
import pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parents[1]
SHA = "68ef9d9c8b233975b4c0d7c0a365cb7c21068f95ab63bea8f31bfb8ab8b88bcb"
ORDER = ["warehouse", "kitting", "assembly", "warehouse"]
HEAD = [
    "shift",
    "row",
    "allow_ms",
    "start_ms",
    "station_ms",
    "return_ms",
    "finish_ms",
    "failure_step",
]


def relative(t, t0):
    d = t - t0
    assert d.microseconds % 1000 == 0
    return d // timedelta(milliseconds=1)


def read(z, key):
    return pq.ParquetFile(io.BytesIO(z.read(key))).read().to_pylist()


def load(src):
    if hashlib.sha256(src.read_bytes()).hexdigest() != SHA:
        raise ValueError("expected MoRoOp 1.0.1")
    records = []
    counters = Counter()
    with ZipFile(src) as z:
        assert sum(i.file_size for i in z.infolist()) < 30_000_000
        for f in sorted(k for k in z.namelist() if k.endswith("_jobs.parquet")):
            label = f.split("/")[1]
            jobs = read(z, f)
            ops = read(z, f.replace("_jobs.parquet", "_operations.parquet"))
            assert len({x["id"] for x in jobs}) == len(jobs)
            by_id = {x["id"]: x for x in ops}
            assert len(by_id) == len(ops)
            used = set()
            counters["shifts"] += 1
            counters["jobs"] += len(jobs)
            counters["operations"] += len(ops)
            kits = []
            eight = min(
                j["release_date"] for j in jobs if j["release_date"]
            ) + timedelta(hours=8)
            for j in jobs:
                ids = json.loads(j["operations"])
                seq = [by_id[k] for k in ids]
                for k, v in enumerate(seq):
                    assert v["id"] not in used and v["job_id"] == j["id"]
                    used.add(v["id"])
                kind = json.loads(j["payload"])["job_type"]
                counters[kind] += 1
                if kind != "kit supply":
                    assert j["due_date"] is None
                    continue
                assert [json.loads(t["payload"])["goal"] for t in seq] == ORDER
                for idx, t in enumerate(seq):
                    deps = json.loads(t["dependencies"])
                    assert [
                        (d["dependency_type"], d["depends_on_operation_id"])
                        for d in deps
                    ] == ([] if idx == 0 else [("FINISH_TO_START", seq[idx - 1]["id"])])
                assert all(
                    t["state"] == "COMPLETED" and t["outcome"] in ["SUCCESS", "FAILURE"]
                    for t in [j, *seq]
                )
                bad = [k for k, t in enumerate(seq, 1) if t["outcome"] != "SUCCESS"]
                assert len(bad) <= 1 and (j["outcome"] == "SUCCESS") == (not bad)
                assert all(
                    t["termination_reason"] == "TIMEOUT"
                    for t in seq
                    if t["outcome"] != "SUCCESS"
                )
                r = j["release_date"]
                assert r and j["due_date"] >= r
                ops_times = [v[k] for v in seq for k in ("start_time", "finish_time")]
                assert all(t for t in ops_times + [j["start_time"], j["finish_time"]])
                counters["op_time_disorder"] += int(sorted(ops_times) != ops_times)
                assert r <= seq[2]["finish_time"] <= seq[3]["finish_time"]
                assert r <= j["start_time"] <= j["finish_time"]
                counters["job_start_after_first_start"] += int(
                    j["start_time"] > seq[0]["start_time"]
                )
                counters["job_finish_before_last_finish"] += int(
                    j["finish_time"] < seq[3]["finish_time"]
                )
                counters["job_vs_last_outcome_diff"] += int(
                    j["outcome"] != seq[3]["outcome"]
                )
                counters["job_vs_last_clock_diff"] += int(
                    j["finish_time"] != seq[3]["finish_time"]
                )
                counters["kit_finishes_after_8h_from_first_request"] += int(
                    j["finish_time"] > eight
                )
                counters["kit_due_after_8h_from_first_request"] += int(
                    j["due_date"] > eight
                )
                counters["kit_released_after_8h_from_first_request"] += int(r > eight)
                kits.append(
                    (
                        r,
                        [
                            relative(t, r)
                            for t in (
                                j["due_date"],
                                j["start_time"],
                                seq[2]["finish_time"],
                                seq[3]["finish_time"],
                                j["finish_time"],
                            )
                        ]
                        + [bad[0] if bad else 0],
                    )
                )
            assert len(used) == len(ops)
            for i, (r, kit) in enumerate(sorted(kits), 1):
                records.append([label, i, *kit])
    assert (
        len(records) == 1038
        and counters["shifts"] == 9
        and counters["jobs"] == 1382
        and counters["operations"] == 4815
    )
    return records, counters


def metrics(rs, grace=0):
    c = Counter(
        dict.fromkeys(
            [
                "n",
                "a",
                "b",
                "c",
                "d",
                "both",
                "a_only",
                "b_only",
                "neither",
                "c_only",
                "b_not_c",
                "failed",
                "finished_late",
                "d_ne_b",
            ],
            0,
        )
    )
    for shift, row, due, start, station, ret, end, bad in rs:
        a = bad != 3 and station <= due + grace
        b = not bad and end <= due + grace
        strict = bad in (0, 4) and station <= due + grace
        d = not bad and ret <= due + grace
        c.update(
            {
                "n": 1,
                "a": int(a),
                "b": int(b),
                "c": int(strict),
                "d": int(d),
                "failed": int(bool(bad)),
                "finished_late": int(not bad and not b),
                "d_ne_b": int(d != b),
            }
        )
        c["both" if a and b else "a_only" if a else "b_only" if b else "neither"] += 1
        c["c_only"] += int(strict and not b)
        c["b_not_c"] += int(b and not strict)
    assert c["n"] == c["b"] + c["failed"] + c["finished_late"]
    return dict(c)


def duration(rs):
    def pair(v):
        n = len(v)
        return dict(
            n=n,
            median_ms=stats.median(v),
            p90_ms=sorted(v)[(9 * n + 9) // 10 - 1],
            min_ms=min(v),
            max_ms=max(v),
        )

    return {
        "to_start": pair([r[3] for r in rs]),
        "execution": pair([r[6] - r[3] for r in rs]),
        "station_to_end_success": pair([r[6] - r[4] for r in rs if not r[7]]),
        "finish_minus_last_op": pair([r[6] - r[5] for r in rs]),
        "due_after_release": pair([r[2] for r in rs]),
    }


def run(src):
    rs, counts = load(src)
    groups = defaultdict(list)
    for r in rs:
        groups[r[0]].append(r)
    data = {}
    for grace in [0, 30_000, 60_000]:
        rows = {k: metrics(v, grace) for k, v in groups.items()}
        sm = metrics(rs, grace)
        data[str(grace)] = dict(
            all=sm,
            shifts=rows,
            successful=metrics([r for r in rs if not r[-1]], grace),
            macro={k: stats.mean(v[k] / v["n"] for v in rows.values()) for k in "abcd"},
        )
        print(grace, sm)
    print(counts)
    dst = ROOT / "data"
    dst.mkdir(exist_ok=True)
    with (dst / "kits.csv").open("w", newline="") as fp:
        w = csv.writer(fp, lineterminator="\n")
        w.writerow(HEAD)
        w.writerows(rs)
    (dst / "summary.json").write_text(
        json.dumps(
            dict(source=SHA, checks=dict(counts), duration=duration(rs), analysis=data),
            indent=2,
        )
        + "\n"
    )


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("source", type=Path)
    run(p.parse_args().source)
