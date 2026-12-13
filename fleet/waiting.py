"""One-factor checks for off-aisle waiting in the synthetic warehouse."""

from pathlib import Path
from copy import deepcopy
import argparse
import csv
import json
import tomllib
from run import D, check_source, digest, RATES, POLICIES, scenario, stem, launch

NAMES = ("original", "unused", "assigned")
SEEDS3 = tuple(range(301, 333))
SEEDS4 = tuple(range(401, 433))


def spots():
    return [
        (f"S{r}P{c}", f"R{r}C{c}", 8.0 * c, -8.0 if not r else 48.0)
        for r in (0, 5)
        for c in range(8)
    ]


def add_spurs(root, cache):
    data = json.loads((root / "scenarios/warehouse.lif.json").read_text())
    tab = data["origins"][0]["layouts"][0]
    for new, old, x, y in spots():
        v = deepcopy(next(j for j in tab["nodes"] if j["nodeId"] == old))
        assert v["nodePosition"]["x"] == x and abs(v["nodePosition"]["y"] - y) == 8
        v.update(nodeId=new, nodePosition=dict(x=x, y=y))
        tab["nodes"].append(v)
        for a, b in [(new, old), (old, new)]:
            edge = deepcopy(tab["edges"][0])
            edge.update(edgeId=a + "-" + b, startNodeId=a, endNodeId=b)
            tab["edges"].append(edge)
    assert len({r["nodeId"] for r in tab["nodes"]}) == len(tab["nodes"]) == 72
    assert len({r["edgeId"] for r in tab["edges"]}) == len(tab["edges"]) == 130
    target = cache / "spurs.lif.json"
    payload = json.dumps(data, separators=(",", ":")) + "\n"
    if target.exists():
        assert payload == target.read_text()
    else:
        target.write_text(payload)


def create(template, seed, rate, policy, n, variant):
    assert variant in NAMES
    s = scenario(template, seed, rate, policy, n, variant)
    settings = tomllib.loads(s)
    if variant != "original":
        s = s.replace('lif = "warehouse.lif.json"', 'lif = "spurs.lif.json"')
        settings["lif"] = "spurs.lif.json"
    if variant == "assigned":
        ids = [r[0] for r in spots()]
        s += "\n[waiting]\nnodes = " + json.dumps(ids) + "\n"
        settings["waiting"] = {"nodes": ids}
    assert tomllib.loads(s) == settings
    return s


def more():
    for seed in (*SEEDS3, *SEEDS4):
        for rate in RATES if seed in SEEDS3 else [300]:
            for policy in POLICIES:
                for n in (12, 16):
                    for mode in NAMES:
                        yield seed, rate, policy, n, mode


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("checkout", type=Path)
    ap.add_argument("cache", type=Path)
    ap.add_argument("--workers", type=int, default=3)
    ap.add_argument("--test", action="store_true")
    ap.add_argument("--fresh", action="store_true")
    args = ap.parse_args()
    assert (
        digest(D / "followup.md")
        == "0362d00f7431f0e9624b9e3fca7e749a75782b7135b10a8cfbee9315ed4ad09a"
    )
    root = args.checkout.resolve()
    cache = args.cache.resolve()
    check_source(root)
    cache.mkdir(exist_ok=True, parents=True)
    add_spurs(root, cache)
    items = list(more())
    assert len(items) == len(set(items)) == 1920
    if args.test:
        items = [r for r in items if r[0] == 301 and r[1] == 300]
    results = launch(root, cache, items, args.workers, args.fresh, create)
    for cfg, row in zip(items, results):
        val = json.loads((cache / (stem(cfg) + ".json")).read_text()).get("keep_clear")
        assert (val is not None) == (row["variant"] == "assigned")
        row["relocations"] = val["trips"] if val else 0
    dest = cache / "probe.csv" if args.test else D / "waiting.csv"
    with dest.open("w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=list(results[0]), lineterminator="\n")
        w.writeheader()
        w.writerows(results)
    print(len(results), dest.name, digest(dest))
