"""Second calculation for the lab example. No imports from the first analysis.

Use the job CSV alone or supply the original MoRoOp archive for the SQLite,
operation, dispatcher and status checks. Emits counts and relative offsets only.
"""

from __future__ import annotations
import argparse
import csv
import hashlib
import io
import json
import sqlite3
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

M = 60_000
L = 60 * M
END = 8 * L
DOMAIN = END - L
HERE = Path(__file__).resolve().parent
DIGEST = "68ef9d9c8b233975b4c0d7c0a365cb7c21068f95ab63bea8f31bfb8ab8b88bcb"
TARGET = "2026_07_30_morning"


def load_raw(path):
    import pyarrow as pa
    import pyarrow.parquet as pq

    raw = path.read_bytes()
    assert hashlib.sha256(raw).hexdigest() == DIGEST
    d = sqlite3.connect(":memory:")
    d.executescript("""
    CREATE TABLE requests(label text,id text,release integer,finish integer,ok integer,steps text,PRIMARY KEY(label,id));
    CREATE TABLE ops(label text,id text,req text,t integer,ok integer,PRIMARY KEY(label,id));
    CREATE TABLE events(label text,kind text,op text,t integer);
    CREATE TABLE obs(label text,kind text,t integer);
    """)
    origins = {}
    with zipfile.ZipFile(io.BytesIO(raw)) as z:

        def read(n, columns):
            tab = pq.ParquetFile(io.BytesIO(z.read(n))).read(columns=columns)
            for i, field in enumerate(tab.schema):
                if pa.types.is_timestamp(field.type):
                    assert field.type.unit == "us"
                    tab = tab.set_column(i, field.name, tab.column(i).cast(pa.int64()))
            return tab.to_pylist()

        for n in [s for s in z.namelist() if s.endswith("_jobs.parquet")]:
            key = n.split("/")[1]
            jobs = read(
                n,
                [
                    "id",
                    "release_date",
                    "finish_time",
                    "payload",
                    "outcome",
                    "operations",
                ],
            )
            origins[key] = min(
                r["release_date"] for r in jobs if r["release_date"] is not None
            )

            def to_ms(t):
                diff = t - origins[key]
                assert diff % 1000 == 0
                return diff // 1000

            def other(name, cols):
                return read(n.replace("_jobs.", f"_{name}."), cols)

            d.executemany(
                "INSERT INTO requests VALUES (?,?,?,?,?,?)",
                [
                    (
                        key,
                        r["id"],
                        to_ms(r["release_date"]),
                        to_ms(r["finish_time"]),
                        r["outcome"] == "SUCCESS",
                        r["operations"],
                    )
                    for r in jobs
                    if json.loads(r["payload"])["job_type"] == "kit supply"
                ],
            )
            d.executemany(
                "INSERT INTO ops VALUES (?,?,?,?,?)",
                [
                    (
                        key,
                        r["id"],
                        r["job_id"],
                        to_ms(r["finish_time"]),
                        r["outcome"] == "SUCCESS",
                    )
                    for r in other(
                        "operations", ["id", "job_id", "finish_time", "outcome"]
                    )
                ],
            )
            d.executemany(
                "INSERT INTO events VALUES (?,?,?,?)",
                [
                    (key, e["event_type"], e["operation_id"], to_ms(e["created_at"]))
                    for e in other(
                        "dispatch_events", ["created_at", "event_type", "operation_id"]
                    )
                ],
            )
            if key == TARGET:
                for kind in ["raw", "cleaned"]:
                    d.executemany(
                        "INSERT INTO obs VALUES (?,?,?)",
                        [
                            (key, kind, to_ms(w["created_at"]))
                            for w in other("robot_state_" + kind, ["created_at"])
                        ],
                    )
    assert len(origins) == 9
    counts = [
        d.execute("SELECT count(*) FROM " + table).fetchone()[0]
        for table in ["requests", "ops", "events"]
    ]
    assert counts == [1038, 4815, 19352]
    result = list(
        d.execute("""
        SELECT r.label,r.release,r.finish,r.ok,o.t,e.t
        FROM requests r JOIN ops o ON o.label=r.label AND o.req=r.id AND o.id=json_extract(r.steps,'$[3]')
        JOIN events e ON e.label=o.label AND e.op=o.id AND e.kind IN ('operation_completed','operation_failed')
        WHERE r.ok=(SELECT min(ok) FROM ops p WHERE p.req=r.id AND p.label=r.label)
        GROUP BY r.label,r.id HAVING count(*)=1 ORDER BY r.label,r.release""")
    )
    assert len(result) == 1038
    metrics = {}
    for k, stmt, args in [
        ("dispatch", "SELECT t FROM events WHERE label=?", (TARGET,)),
        ("raw_states", "SELECT t FROM obs WHERE label=? AND kind=?", (TARGET, "raw")),
        (
            "cleaned_states",
            "SELECT t FROM obs WHERE label=? AND kind=?",
            (TARGET, "cleaned"),
        ),
    ]:
        times = sorted(r[0] for r in d.execute(stmt, args))
        lo, hi = 819170, 4419170
        hits = [v for v in times if lo < v <= hi]
        gap = max(b - a for a, b in zip(times, times[1:]) if b > lo and a < hi)
        metrics[k] = dict(observations=len(hits), longest_intersecting_gap_ms=gap)
    d.close()
    return result, metrics


def stats(r, endpoint):
    # A success at t contributes along the start-time interval [t-L,t).
    # Sweep the edges of these intervals, including the final singleton.
    values = [(a, b if endpoint == "job" else u, ok) for a, b, ok, u in r]
    ticks = defaultdict(int)
    ticks[0] = ticks[DOMAIN] = 0
    fin = [b for a, b, ok in values if ok]
    for t in fin:
        if t <= 0 or t > END:
            continue
        ticks[max(0, t - L)] += 1
        if t <= DOMAIN:
            ticks[t] -= 1
    times = sorted(ticks)
    hist = Counter()
    previous = qty = 0
    floor = len(values)
    at_min = None
    for t in times:
        if t > previous:
            hist[qty] += t - previous
        qty += ticks[t]
        if qty < floor:
            floor = qty
            at_min = t
        previous = t
    assert sum(hist.values()) == DOMAIN

    def count(s):
        return sum(s < t <= s + L for t in fin)

    hour = [count(x) for x in range(0, END, L)]
    grid = min(map(count, range(0, DOMAIN + 1, M)))

    def row(s):
        return [
            s,
            sum(a <= s < b for a, b, _ in values),
            sum(s < a <= s + L for a, _, _ in values),
            sum(a <= s + L and b > s for a, b, _ in values),
            count(s),
            sum(s < b <= s + L and not ok for _, b, ok in values),
            sum(a <= s + L < b for a, b, _ in values),
        ]

    # Different verification of the minimum from sorted success times. A failure
    # to reach a target k must already exist at zero or just after dropping a success.
    test_starts = [0] + [t for t in fin if 0 < t <= DOMAIN]
    assert min(map(count, test_starts)) == floor
    assert count(at_min) == floor
    return dict(
        successes=sum(hour),
        fixed=min(hour),
        grid=grid,
        minimum=floor,
        first=at_min,
        max_start=DOMAIN,
        hist=dict(sorted(hist.items())),
        under_ms=sum(dur for v, dur in hist.items() if v < 12),
        worst=row(at_min),
        hours=[row(k * L) for k in range(8)],
    )


def check(src, zip_path=None):
    def read_csv(key):
        with (src / (key + ".csv")).open(newline="") as fh:
            return list(csv.DictReader(fh))

    requests = read_csv("requests")
    rows = [
        (
            r["shift"],
            int(r["release_ms"]),
            int(r["finish_ms"]),
            int(r["ok"]),
            int(r["operation_ms"]),
        )
        for r in requests
    ]
    assert len(rows) == 1038
    groups = defaultdict(list)
    for k, *row in rows:
        groups[k].append(row)
    assert len(groups) == 9
    for label in ["job", "operation"]:
        summaries = read_csv("shifts-" + label)
        fixed = read_csv("hours-" + label)
        assert len(summaries) == 9 and len(fixed) == 72
        findings = {}
        for s in summaries:
            key = s["shift"]
            r = stats(groups[key], label)
            for a, b in [
                ("successes", "delivered"),
                ("fixed", "min_fixed"),
                ("minimum", "min_rolling"),
                ("grid", "min_rolling_grid"),
                ("first", "worst_from_ms"),
            ]:
                assert int(s[b]) == r[a], (key, a)
            hours = [
                [int(c) for a, c in v.items() if a != "shift"]
                for v in fixed
                if v["shift"] == key
            ]
            assert r["hours"] == hours
            findings[key] = r
        cuts = read_csv("targets-" + label)
        assert len(cuts) == 30
        for j, v in enumerate(cuts, 1):
            assert int(v["q"]) == j
            for a, b, scale in [
                ("successes", "mean_pass", 8),
                ("fixed", "fixed_pass", 1),
                ("minimum", "rolling_pass", 1),
            ]:
                assert sum(r[a] >= j * scale for r in findings.values()) == int(v[b])
            for k, f in [
                ("missing", lambda h: max(0, j - h[4])),
                ("supply_bound", lambda h: max(0, j - h[3])),
                ("fixed_under", lambda h: h[4] < j),
                ("fixed_supply_insufficient", lambda h: h[3] < j),
            ]:
                assert sum(f(h) for r in findings.values() for h in r["hours"]) == int(
                    v[k]
                )
        if label == "job":
            job = {
                k: {a: v for a, v in x.items() if a != "hours"}
                for k, x in findings.items()
            }
    inspect = job[TARGET]
    assert inspect["hist"][0] == 5640 and inspect["grid"] == 1
    assert inspect["worst"] == [819170, 0, 14, 14, 0, 1, 13]
    times = sorted(x[1] for x in groups[TARGET] if x[2])
    large = [(a, b) for a, b in zip(times, times[1:]) if b - a > L]
    assert large == [(819170, 4424810)]
    res = dict(hours_checked=144, targets_checked=60, starts=job)
    if zip_path:
        raw, metrics = load_raw(zip_path)
        assert [t[:5] for t in raw] == rows
        assert metrics["dispatch"]["observations"] == 91
        assert metrics["cleaned_states"]["observations"] == 270
        res["archive"] = metrics
        delta = [e - u for _, _, _, _, u, e in raw]
        res["event_minus_last_operation_ms"] = [min(delta), max(delta)]
        # Event time may differ from finish time. Document, never overwrite.
        event_ledger = defaultdict(list)
        for k, r, _, x, u, e in raw:
            event_ledger[k].append((r, e, x, u))
        res["dispatch_time_floor"] = {
            k: stats(r, "job")["minimum"] for k, r in event_ledger.items()
        }
    return res


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("archive", type=Path, nargs="?")
    cli.add_argument("--data", type=Path, default=HERE / "data")
    cli.add_argument("--write", action="store_true")
    args = cli.parse_args()
    report = check(args.data, args.archive)
    if args.write:
        if not args.archive:
            raise SystemExit("Full archive required to update reference report")
        (args.data / "review.json").write_text(json.dumps(report, indent=2) + "\n")
    for k, r in report["starts"].items():
        print(k, r["fixed"], r["minimum"], r["under_ms"], r["worst"])
    print("Checked", report.get("archive"), report.get("event_minus_last_operation_ms"))
