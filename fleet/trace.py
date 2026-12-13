"""Regenerate twelve position replays and check their clocks against 30-minute summaries."""

from pathlib import Path
from itertools import zip_longest
from math import tau
from base64 import b64encode
import struct
import json
import subprocess
import sys
import gzip
import hashlib
from run import check_source, stem, collect, SIZES, POLICIES, D


def export(root, runs, stage, follow=False):
    check_source(root)
    stage.mkdir(exist_ok=True, parents=True)
    shots = {}
    events = []
    mapdata = None
    sampled = 0
    configs = (
        [(301, 300, "traffic", n, v) for n in (12, 16) for v in ("unused", "assigned")]
        if follow
        else [(101, 300, p, n, "main") for p in POLICIES for n in SIZES]
    )
    for cfg in configs:
        seed, rate, policy, n, mode = cfg
        k = stem(cfg)
        content = (runs / (k + ".toml")).read_text()
        raw = json.loads((runs / (k + ".json")).read_text())
        row = collect(cfg, raw)
        # Finer periods do not change the demand process. Check all other output fields.
        cfgfile = runs / (k + "-fine.toml")
        rate = json.dumps([300.0] * 3600 + [0.0] * 3600)
        lines = [
            "demand_period = 0.25"
            if s.startswith("demand_period =")
            else "demand_per_hour = " + rate
            if s.startswith("demand_per_hour =")
            else s
            for s in content.splitlines()
        ]
        cfgfile.write_text("\n".join(lines) + "\n")
        rec = stage / (k + ".jsonl")
        src = subprocess.check_output(
            [
                root / "target/release/botsim",
                "--record",
                rec,
                "--record-interval",
                "0.25",
                cfgfile,
            ],
            cwd=stage,
        )
        small = json.loads(src)
        large = raw.pop("periods")
        fine = small.pop("periods")
        assert raw == small and len(large) == 30 and len(fine) == 7200
        for j, z in enumerate(large):
            for field in ("done", "arrived"):
                assert sum(v[field] for v in fine[240 * j : 240 * j + 240]) == z[field]
        a = [j for j, z in enumerate(fine) for _ in range(z["arrived"])]
        f = [j for j, z in enumerate(fine) for _ in range(z["done"])]
        assert len(a) == row["offered"] and len(f) == row["by30"]
        if shots:
            assert a == events
        events = a
        queue = [0] + [j["queue_at_end"] for j in fine]
        for j in range(30):
            assert queue[(j + 1) * 240] == large[j]["queue_at_end"]
        assert not row["rejected"]
        queue[-1] = row["waiting"]
        changes = [[j, v] for j, v in enumerate(queue) if j == 0 or queue[j - 1] != v]
        open_jobs = 0
        for j, z in enumerate(fine, 1):
            open_jobs += z["arrived"] - z["done"]
            assert 0 <= open_jobs - queue[j] <= n, (k, j, open_jobs, queue[j], n)
        assert open_jobs - queue[-1] == row["active"]
        with rec.open() as handle:
            lay = json.loads(next(handle))
            assert (len(lay["nodes"]), len(lay["edges"])) == (
                (72, 130) if follow else (56, 98)
            )
            current = dict(
                nodes=[[r["x"], r["y"]] for r in lay["nodes"]],
                paths=[[r["start"], r["end"]] for r in lay["edges"]],
            )
            if mapdata is not None:
                assert mapdata == current
            mapdata = current
            buf = bytearray()
            for i, line in zip_longest(range(7201), handle):
                frame = json.loads(line)
                assert (
                    frame["tick"] == i * 5
                    and frame["time"] == i / 4
                    and len(frame["robots"]) == n
                )
                dead = {z for g in frame["deadlocks"] for z in g}
                assert not frame["overlapping"]
                for j, bot in enumerate(frame["robots"]):
                    assert bot["id"] == "ACME/R-" + str(j + 1).zfill(3)
                    x = round((bot["x"] + 8) * 20)
                    y = round((bot["y"] + 8) * 16)
                    r = round(bot["heading"] * 256 / tau) % 256
                    status = (
                        "Idle",
                        "Driving",
                        "Turning",
                        "Acting",
                        "WaitingForRelease",
                        "Held",
                    ).index(bot["status"])
                    if j in dead:
                        status = 6
                    assert 0 <= x < 2048 and 0 <= y < 1024
                    buf += struct.pack("<I", x + (y << 11) + (r << 21) + (status << 29))
                    sampled += 1
        z = gzip.compress(bytes(buf), compresslevel=9, mtime=0)
        entry = dict(
            size=n,
            rule=policy,
            variant=mode,
            marks=f,
            queue=changes,
            sha256=hashlib.sha256(buf).hexdigest(),
            positions=b64encode(z).decode(),
        )
        shots[(mode if follow else policy) + str(n)] = entry
        print(k, len(f), len(z), flush=True)
        rec.unlink()
        cfgfile.unlink()
    assert sampled == 7201 * (56 if follow else 80)
    obj = {"arrivals": events, "map": mapdata, "runs": shots}
    (D / ("siding.json" if follow else "replay.json")).write_text(
        json.dumps(obj, separators=(",", ":")) + "\n"
    )
    print("vehicle samples", sampled)


if __name__ == "__main__":
    export(*(Path(s).resolve() for s in sys.argv[1:4]), follow="--follow" in sys.argv)
