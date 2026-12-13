"""Pinned simulator inputs, paired workloads, and complete run accounting."""

from pathlib import Path
from functools import lru_cache
from concurrent.futures import ThreadPoolExecutor
import argparse
import csv
import subprocess
import json
import hashlib
import re
import shutil
import tomllib
import sys
import time

D = Path(__file__).resolve().parent
REV = "5aabf8c7f05988377ea63d570b4e17370995e6c7"
FIX = {
    "scenarios/warehouse_rush.toml": "a9e8f85321c50f903c4441fb90e7e15ca033a6ad8149a3087061c25967280669",
    "scenarios/warehouse.toml": "21cf73f60826699987518bd741e1ca81e100cd8355e585a8d7023a82fc12f1e9",
    "scenarios/warehouse.lif.json": "2a73a868aedc3bbd0800b208988b132fbd56eef38c036320d709a5a275a1d314",
    "scenarios/diff_robot.factsheet.json": "b9ee76d69e987b0b78cf716cee824984d126130e8da8c06edc5a4ce12607fdc3",
    "crates/sim/src/jobs.rs": "f272096e8f40fc4ef59f76bf7fa25a3e8d2e02be7facad62a331c1e66d2f0812",
    "Cargo.lock": "07f76c2da7e4485a4fe422653c7d7edf95d347e72ea99db8701b209706789acb",
}
SEEDS = tuple(range(101, 133)) + tuple(range(201, 233))
RATES = (100, 200, 300, 400)
POLICIES = ("baseline", "traffic")
SIZES = (4, 8, 12, 16)


def digest(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()


def check_source(root):
    for f, h in FIX.items():
        assert digest(root / f) == h, f
    assert (
        digest(D / "plan.md")
        == "481a7e5a13a987f6a0ff3e802c1fba78ea4e7e591ff362cd0cdf4ce07dfe999c"
    )
    assert (root / "target/release/botsim").is_file()
    a, b = [
        tomllib.loads((root / "scenarios" / file).read_text())
        for file in ("warehouse.toml", "warehouse_rush.toml")
    ]
    assert a["robot"][0]["start_nodes"] == b["robot"][0]["start_nodes"][:12]
    assert (
        a["disturbances"] == b["disturbances"]
        and a["jobs"]["nodes"] == b["jobs"]["nodes"]
    )


@lru_cache(maxsize=512)
def arrivals(seed, rate):
    """Recompute the jobs stream from the source algorithm. Eight distinct single-node places."""
    mask = (1 << 64) - 1
    h = 0xCBF29CE484222325
    for byte in b"jobs":
        h = ((h ^ byte) * 0x100000001B3) & mask
    state = seed ^ h

    def word():
        nonlocal state
        state = (state + 0x9E3779B97F4A7C15) & mask
        a = state
        a = ((a ^ (a >> 30)) * 0xBF58476D1CE4E5B9) & mask
        a = ((a ^ (a >> 27)) * 0x94D049BB133111EB) & mask
        return a ^ (a >> 31)

    word()
    p = rate / 3600 * 0.05
    jobs = []
    minutes = [0] * 30
    for tick in range(18000):
        if (word() >> 11) / 2**53 < p:
            a = word() * 8 >> 64
            b = word() * 7 >> 64
            jobs.append([tick, a, b + int(b >= a)])
            minutes[tick // 1200] += 1
    sha = hashlib.sha256(json.dumps(jobs, separators=(",", ":")).encode()).hexdigest()
    return minutes, sha


def matrix():
    for seed in SEEDS:
        for rate in RATES:
            for policy in POLICIES:
                for n in SIZES:
                    yield seed, rate, policy, n, "main"
                if rate == 300:
                    for row in (1, 2, 3):
                        yield seed, rate, policy, 12, "drop" + str(row)
                    for n in (12, 16):
                        yield seed, rate, policy, n, "quiet"


def stem(cfg):
    return "-".join(map(str, cfg))


def scenario(template, seed, rate, policy, n, variant):
    src = tomllib.loads(template)
    starts = src["robot"][0]["start_nodes"][:n]
    if variant.startswith("drop"):
        starts = [
            s
            for s in src["robot"][0]["start_nodes"]
            if not s.startswith("R" + variant[-1] + "C")
        ]
    assert len(starts) == n
    rates = [float(rate)] * 15 + [0.0] * 15
    pairs = [
        (r"^name = .*$", 'name = "' + stem((seed, rate, policy, n, variant)) + '"'),
        (r"^seed = .*$", "seed = " + str(seed)),
        (r"^duration = .*$", "duration = 1800.0"),
        (r"^policy = .*$", 'policy = "' + policy + '"'),
        (r"^start_nodes = \[[^\]]*\]", "start_nodes = " + json.dumps(starts)),
        (
            r"^rate_per_hour = .*$",
            "demand_period = 60.0\ndemand_per_hour = " + json.dumps(rates),
        ),
    ]
    if variant == "quiet":
        pairs.append((r"^enabled = true$", "enabled = false"))
    for pat, replace in pairs:
        template, k = re.subn(pat, replace, template, flags=re.M)
        assert k == 1, (pat, replace, k)
    src.update(
        name=stem((seed, rate, policy, n, variant)),
        seed=seed,
        duration=1800.0,
        policy=policy,
    )
    src["robot"][0]["start_nodes"] = starts
    src["jobs"].pop("rate_per_hour")
    src["jobs"].update(demand_period=60.0, demand_per_hour=rates)
    src["disturbances"]["enabled"] = variant != "quiet"
    assert src == tomllib.loads(template)
    return template


def collect(cfg, row):
    seed, rate, policy, n, variant = cfg
    assert row["seed"] == seed and row["scenario"] == stem(cfg)
    assert (
        row["ticks"] == 36000
        and not row["stopped_at_first_deadlock"]
        and len(row["robots"]) == n
    )
    periods = row["periods"]
    jobs = row["jobs"]
    flags = row["deadlocks"]
    assert len(periods) == 30
    expected, sha = arrivals(seed, rate)
    assert [r["arrived"] for r in periods] == expected
    assert [r["start"] for r in periods] == list(range(0, 1800, 60))
    assert [r["demand_per_hour"] for r in periods] == [rate] * 15 + [0] * 15
    trace = [r["done"] for r in periods]
    assert sum(expected) == jobs["created"] and sum(trace) == jobs["done"]
    left = jobs["waiting_for_robot"] + jobs["in_progress"] + jobs["rejected"]
    assert left == jobs["created"] - jobs["done"] == sum(r["not_done"] for r in periods)
    assert len(flags) == row["deadlock_count"]
    assert len(row["collisions"]) == row["collision_count"]
    if variant == "quiet":
        assert not row["random_stops"]
    gap = stall = backlog = 0
    for a, f in zip(expected, trace):
        backlog += a - f
        assert backlog >= 0
        gap = gap + 1 if backlog and not f else 0
        stall = max(stall, gap)
    return dict(
        seed=seed,
        rate=rate,
        policy=policy,
        robots=n,
        variant=variant,
        offered=sum(expected),
        by15=sum(trace[:15]),
        by30=sum(trace),
        waiting=jobs["waiting_for_robot"],
        active=jobs["in_progress"],
        rejected=jobs["rejected"],
        cycles=len(flags),
        open_cycles=sum(r["ended_time"] is None for r in flags),
        overlaps=row["collision_count"],
        stall_minutes=stall,
        task_hash=sha,
        arrivals=" ".join(map(str, expected[:15])),
        done=" ".join(map(str, trace)),
    )


def launch(root, cache, configs, workers, refresh=False, creator=scenario):
    check_source(root)
    cache.mkdir(parents=True, exist_ok=True)
    for key in FIX:
        if key.endswith(".json"):
            src = root / key
            dst = cache / Path(key).name
            if not dst.is_file():
                shutil.copyfile(src, dst)
            assert digest(dst) == FIX[key]
    template = (root / "scenarios/warehouse_rush.toml").read_text()
    exe = root / "target/release/botsim"

    def get(cfg):
        key = stem(cfg)
        dest = cache / (key + ".json")
        source = cache / (key + ".toml")
        content = creator(template, *cfg)
        if (
            not refresh
            and dest.is_file()
            and source.is_file()
            and source.read_text() == content
        ):
            return collect(cfg, json.loads(dest.read_text()))
        source.write_text(content)
        job = subprocess.run([exe, source], cwd=cache, capture_output=True, timeout=180)
        if job.returncode:
            raise ValueError(key, job.returncode, job.stderr.decode()[:300])
        data = json.loads(job.stdout)
        row = collect(cfg, data)
        dest.write_bytes(job.stdout)
        return row

    out = []
    t = time.monotonic()
    with ThreadPoolExecutor(max_workers=workers) as pool:
        for i, r in enumerate(
            pool.map(get, configs, buffersize=workers * 2)
            if sys.version_info >= (3, 14)
            else pool.map(get, configs)
        ):
            out.append(r)
            if i % 64 == 0:
                print(
                    i + 1,
                    "of",
                    len(configs),
                    "after",
                    round(time.monotonic() - t, 2),
                    "s",
                    flush=True,
                )
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("checkout", type=Path)
    ap.add_argument("cache", type=Path)
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--test", action="store_true")
    ap.add_argument("--fresh", action="store_true")
    args = ap.parse_args()
    items = list(matrix())
    assert len(items) == 2688 and len(set(items)) == len(items)
    if args.test:
        items = [row for row in items if row[0] == 101 and row[1] == 300]
    results = launch(
        args.checkout.resolve(), args.cache.resolve(), items, args.workers, args.fresh
    )
    assert len(results) == len(items)
    dest = args.cache / "probe.csv" if args.test else D / "runs.csv"
    with dest.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(results[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(results)
    print(len(results), dest.name, digest(dest))
