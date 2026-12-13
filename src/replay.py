"""Paired, deterministic counterfactuals. No jobs, clocks, or robot connections."""

from collections import defaultdict
from concurrent.futures import ProcessPoolExecutor
from hashlib import sha256
from heapq import heappop, heappush, heapreplace
from math import ceil
from pathlib import Path
import argparse
import csv
import json
import statistics

ROOT = Path(__file__).resolve().parents[1]
HZ = 15
MASK = (1 << 32) - 1


def shuffled(rows, seed):
    p = list(rows)
    if not 0 < seed <= MASK:
        raise ValueError("seed")
    for i in range(len(p) - 1, 0, -1):
        seed ^= (seed << 13) & MASK
        seed ^= seed >> 17
        seed ^= (seed << 5) & MASK
        j = (seed * (i + 1)) >> 32
        p[i], p[j] = p[j], p[i]
    return p


def prepare(rows, lanes, gap=0):
    events = [[] for _ in range(lanes)]
    length = [0] * lanes
    for i, row in enumerate(rows):
        lane = i % lanes
        if i >= lanes:
            length[lane] += gap
        now = length[lane]
        for j in range(1, len(row), 2):
            events[lane].append((now + row[j], row[j + 1]))
        length[lane] += row[0]
    return events, length


def replay(schedule, helpers, setup=0, cutoff=5 * HZ, detail=False):
    events, length = schedule
    n = len(events)
    if helpers < 1 or setup < 0 or cutoff < 0:
        raise ValueError("scenario")
    pending = []
    free = [(0, i) for i in range(helpers)]
    delay = [0] * n
    for i, ev in enumerate(events):
        if ev:
            heappush(pending, (ev[0][0], i, 0))
    waits = []
    busy = 0
    trace = []
    while pending:
        request, lane, j = heappop(pending)
        q = events[lane]
        duration = q[j][1] + setup
        open_time, worker = free[0]
        start = max(request, open_time)
        done = start + duration
        heapreplace(free, (done, worker))
        wait = start - request
        delay[lane] += wait + setup
        waits.append(wait)
        busy += duration
        if detail:
            trace.append([request, lane, worker, start, done])
        if j + 1 < len(q):
            heappush(pending, (q[j + 1][0] + delay[lane], lane, j + 1))
    waits.sort()
    m = len(waits)
    total = sum(waits)
    base = max(t + setup * len(ev) for t, ev in zip(length, events))
    span = max(t + d for t, d in zip(length, delay))
    assert span >= base and sum(delay) == total + m * setup and busy <= span * helpers
    exceed = sum(w > cutoff for w in waits)
    p95 = waits[(95 * m - 1) // 100] if waits else 0
    row = dict(
        requests=m,
        over=exceed,
        p95=p95,
        worst=max(waits, default=0),
        wait=total,
        busy=busy,
        base=base,
        span=span,
    )
    if detail:
        return row, trace
    return row


def summarize(group):
    out = {}
    for field in [
        "over_pct",
        "p95_s",
        "wait_h",
        "worst_s",
        "extra_pct",
        "span_h",
        "load",
        "busy_h",
        "baseline_h",
    ]:
        col = sorted(r[field] for r in group)
        out[field] = [
            round(v, 6)
            for v in (
                col[ceil(0.05 * len(col)) - 1],
                statistics.median(col),
                col[ceil(0.95 * len(col)) - 1],
            )
        ]
    return out


def work(case):
    task, rows, seed = case
    rows = shuffled(rows, seed)
    result = []
    for n in [6] if task else [2, 4, 6, 8, 10]:
        for gap in [0] if task else [0, 15]:
            schedule = prepare(rows, n, gap * HZ)
            for setup in [0] if task else [0, 2]:
                for helpers in [1, 2] if task else range(1, min(3, n) + 1):
                    r = replay(schedule, helpers, setup * HZ)
                    denom = sum(schedule[1]) + setup * HZ * r["requests"]
                    result.append(
                        dict(
                            task=task or "all",
                            lanes=n,
                            helpers=helpers,
                            setup_s=setup,
                            gap_s=gap,
                            seed=seed,
                            **r,
                            over_pct=100 * r["over"] / r["requests"],
                            p95_s=r["p95"] / HZ,
                            worst_s=r["worst"] / HZ,
                            wait_h=r["wait"] / HZ / 3600,
                            busy_h=r["busy"] / HZ / 3600,
                            baseline_h=r["base"] / HZ / 3600,
                            span_h=r["span"] / HZ / 3600,
                            extra_pct=100 * (r["span"] - r["base"]) / r["base"],
                            load=n * r["busy"] / denom,
                        )
                    )
    return result


def run(workers, raw):
    digest = (ROOT / "plan.sha256").read_text().split()[0]
    if digest != sha256((ROOT / "plan.md").read_bytes()).hexdigest():
        raise ValueError("plan changed")
    data = json.loads((ROOT / "data/tapes.json").read_text())
    groups = [("", [t for g in data["tasks"] for t in g["tapes"]])] + [
        (t["en"], t["tapes"]) for t in data["tasks"]
    ]
    cases = ((name, rows, i) for name, rows in groups for i in range(1, 101))
    table = defaultdict(list)
    with ProcessPoolExecutor(max_workers=workers) as ex:
        for rr in ex.map(work, cases, chunksize=4):
            for r in rr:
                k = (r["task"], r["lanes"], r["helpers"], r["setup_s"], r["gap_s"])
                table[k].append(r)
    if raw:
        with raw.open("w", newline="") as f:
            writer = csv.DictWriter(f, fieldnames=list(next(iter(table.values()))[0]))
            writer.writeheader()
            writer.writerows(r for rr in table.values() for r in rr)
    results = []
    for (t, n, h, s, g), rows in table.items():
        assert len(rows) == 100
        results.append(
            dict(
                task=t, lanes=n, helpers=h, setup_s=s, gap_s=g, summary=summarize(rows)
            )
        )
    a, b = (table[("all", 6, h, 0, 0)] for h in [1, 2])
    assert all(i["seed"] == j["seed"] for i, j in zip(a, b))
    changes = sorted(i["over_pct"] - j["over_pct"] for i, j in zip(a, b))
    record = dict(
        primary=[summarize(a), summarize(b)],
        threshold_counts=[sum(i["over_pct"] > 5 for i in rows) for rows in (a, b)],
        change_pp=[changes[4], statistics.median(changes), changes[94]],
        lower_with_two=sum(x > 0 for x in changes),
        seed1=[a[0], b[0]],
    )
    (ROOT / "data/results.json").write_text(
        json.dumps(dict(core=record, cases=results), ensure_ascii=False, indent=1)
        + "\n"
    )
    with (ROOT / "data/primary.csv").open("w", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=list(a[0])[:14])
        writer.writeheader()
        for i, j in zip(a, b):
            for r in (i, j):
                writer.writerow({k: r[k] for k in writer.fieldnames})
    print(json.dumps(record, indent=1))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--workers", type=int, default=2)
    parser.add_argument("--raw", type=Path)
    args = parser.parse_args()
    run(args.workers, args.raw)
