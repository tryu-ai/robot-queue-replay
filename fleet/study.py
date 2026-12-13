"""Recheck paired job streams, count completion outcomes and generate the portable summary."""

from itertools import accumulate
from statistics import mean, median
import csv
import json
from run import D, SEEDS, RATES, POLICIES, SIZES, matrix, arrivals, digest


def read(filename="runs.csv", grid=matrix):
    rows = {}
    with (D / filename).open() as f:
        for r in csv.DictReader(f):
            k = (
                int(r["seed"]),
                int(r["rate"]),
                r["policy"],
                int(r["robots"]),
                r["variant"],
            )
            assert k not in rows
            for x in r:
                if x not in ("policy", "variant", "task_hash", "arrivals", "done"):
                    r[x] = int(r[x])
            a, h = arrivals(k[0], k[1])
            assert (
                r["task_hash"] == h
                and a[:15] == list(map(int, r["arrivals"].split()))
                and sum(a) == r["offered"]
            )
            f = list(map(int, r["done"].split()))
            assert len(f) == 30 and sum(f[:15]) == r["by15"] and sum(f) == r["by30"]
            assert (
                r["by30"] + r["waiting"] + r["active"] + r["rejected"] == r["offered"]
            )
            r["c"] = list(accumulate(f))
            r["a"] = list(accumulate(a))
            r["backlog"] = [x - y for x, y in zip(r["a"], r["c"])]
            assert min(r["backlog"]) >= 0
            r["dry"] = sum(y == 0 and x > 0 for x, y in zip(r["backlog"], f))
            assert r["overlaps"] >= 0 and r["cycles"] >= r["open_cycles"] >= 0
            rows[k] = r
    assert set(rows) == set(grid())
    return rows


def diff(x, y, key="by30"):
    assert len(x) == len(y) and all(
        a["task_hash"] == b["task_hash"] for a, b in zip(x, y)
    )
    z = [b[key] - a[key] for a, b in zip(x, y)]
    return dict(
        n=len(z),
        mean=mean(z),
        median=median(z),
        more=sum(v > 0 for v in z),
        same=z.count(0),
        less=sum(v < 0 for v in z),
        min=min(z),
        max=max(z),
    )


def describe(rs):
    n = len(rs)
    return dict(
        n=n,
        offered=sum(r["offered"] for r in rs),
        by15=sum(r["by15"] for r in rs),
        by30=sum(r["by30"] for r in rs),
        cleared=sum(r["by30"] == r["offered"] for r in rs),
        finished_med=median(r["by30"] for r in rs),
        cycle_runs=sum(r["cycles"] > 0 for r in rs),
        unresolved_runs=sum(r["open_cycles"] > 0 for r in rs),
        overlap_runs=sum(r["overlaps"] > 0 for r in rs),
        rejected=sum(r["rejected"] for r in rs),
        minutes_zero=mean(r["dry"] for r in rs),
        max_stall=max(r["stall_minutes"] for r in rs),
        backlog=[mean(r["backlog"][j] for r in rs) for j in range(30)],
    )


def analyze(rows):
    stats = []
    pairs = []
    for group, seeds in [("a", SEEDS[:32]), ("b", SEEDS[32:]), ("all", SEEDS)]:
        for rate in RATES:
            for policy in POLICIES:
                label = {"group": group, "rate": rate, "rule": policy}

                def get(n, v="main"):
                    return [rows[seed, rate, policy, n, v] for seed in seeds]

                sets = {str(n): get(n) for n in SIZES}
                if rate == 300:
                    sets.update({f"12drop{i}": get(12, f"drop{i}") for i in (1, 2, 3)})
                    sets.update({f"{n}quiet": get(n, "quiet") for n in (12, 16)})
                for k, v in sets.items():
                    stats.append(dict(**label, cell=k, **describe(v)))
                for i, (k, v) in enumerate(sets.items()):
                    for k2, v2 in list(sets.items())[i + 1 :]:
                        if not (
                            k in {"4", "8", "12", "16"} and k2 in {"4", "8", "12", "16"}
                        ):
                            continue
                        pairs.append(
                            dict(
                                **label,
                                base=k,
                                choice=k2,
                                m15=diff(v, v2, "by15"),
                                m30=diff(v, v2),
                            )
                        )
                if rate == 300:
                    for k in ["12drop1", "12drop2", "12drop3", "12quiet"]:
                        k2 = "16quiet" if k.endswith("quiet") else "16"
                        pairs.append(
                            dict(
                                **label,
                                base=k,
                                choice=k2,
                                m15=diff(sets[k], sets[k2], "by15"),
                                m30=diff(sets[k], sets[k2]),
                            )
                        )
    primary = [
        r["m30"]
        for r in pairs
        if r["rate"] == 300
        and r["group"] != "all"
        and r["rule"] == "baseline"
        and r["base"] == "12"
        and r["choice"] == "16"
    ]
    assert len(primary) == 2
    gate = (
        "less"
        if all(r["mean"] <= -2 and r["less"] >= 17 for r in primary)
        else "more"
        if all(r["mean"] >= 2 and r["more"] >= 17 for r in primary)
        else "mixed"
    )
    return dict(
        runs_hash=digest(D / "runs.csv"),
        n=len(rows),
        jobs=sum(r["offered"] for r in rows.values()),
        streams=len(set(r["task_hash"] for r in rows.values())),
        cases=stats,
        comparisons=pairs,
        primary_gate=gate,
    )


def report(stats):
    print(
        "Runs",
        stats["n"],
        "streams",
        stats["streams"],
        "jobs with repeats",
        stats["jobs"],
        "gate",
        stats["primary_gate"],
    )
    for r in stats["comparisons"]:
        if r["rate"] == 300 and r["base"] == "12" and r["choice"] == "16":
            print(r["group"], r["rule"], r["m15"]["mean"], r["m30"])
        if r["group"] == "all" and r["rate"] == 300 and len(r["base"]) > 2:
            print(r["base"], r["rule"], r["m30"]["mean"], r["m30"]["less"])
    for r in stats["cases"]:
        if r["group"] == "all" and len(r["cell"]) < 3:
            print(
                r["rate"],
                r["rule"],
                r["cell"],
                *(round(r[x] / 64, 2) for x in ["offered", "by15", "by30"]),
                *(
                    r[x]
                    for x in [
                        "cleared",
                        "cycle_runs",
                        "unresolved_runs",
                        "overlap_runs",
                    ]
                ),
            )


if __name__ == "__main__":
    stats = analyze(read())
    (D / "summary.json").write_text(json.dumps(stats, separators=(",", ":")) + "\n")
    report(stats)
