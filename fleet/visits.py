"""Post-hoc check for visits to unassigned sidings, sampled every four seconds."""

from concurrent.futures import ThreadPoolExecutor
from tempfile import TemporaryDirectory
from pathlib import Path
import argparse
import csv
import json
import subprocess
from run import check_source, D, stem
from waiting import more


def collect(item, exe, cache, stage):
    key = stem(item)
    q = json.loads((cache / (key + ".json")).read_text())
    with TemporaryDirectory(dir=stage) as tmp:
        filename = Path(tmp) / "states.jsonl"
        blob = subprocess.check_output(
            [
                exe,
                "--record",
                filename,
                "--record-interval",
                "4.0",
                cache / (key + ".toml"),
            ],
            cwd=tmp,
        )
        assert json.loads(blob) == q
        with filename.open() as f:
            assert len(json.loads(next(f))["nodes"]) == 72
            seen = []
            for i, ln in enumerate(f):
                state = json.loads(ln)
                assert state["time"] == i * 4
                if any(bot["y"] < -0.5 or bot["y"] > 40.5 for bot in state["robots"]):
                    seen.append(i * 4)
            assert i == 450
    return [*item[:4], len(seen), seen[0] if seen else "", seen[-1] if seen else ""]


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("checkout", type=Path)
    ap.add_argument("cache", type=Path)
    ap.add_argument("stage", type=Path)
    ap.add_argument("--workers", type=int, default=3)
    args = ap.parse_args()
    root = args.checkout.resolve()
    check_source(root)
    args.stage.mkdir(parents=True, exist_ok=True)
    items = [r for r in more() if r[-1] == "unused"]
    assert len(items) == 640

    def f(r):
        return collect(
            r,
            root / "target/release/botsim",
            args.cache.resolve(),
            args.stage.resolve(),
        )

    with ThreadPoolExecutor(args.workers) as pool:
        out = []
        for i, r in enumerate(pool.map(f, items)):
            if i % 64 == 0:
                print(i, flush=True)
            out.append(r)
    with (D / "visits.csv").open("w", newline="") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow("seed rate policy robots snapshots first_s last_s".split())
        w.writerows(out)
    print(len(out), sum(r[4] > 0 for r in out))
