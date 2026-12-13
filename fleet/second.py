"""Additional paired comparison, including a layout-only control."""

from run import RATES, POLICIES, D, digest
from waiting import more, SEEDS3, SEEDS4, NAMES
from study import read, describe, diff
import json


def analyze(rows):
    units = []
    all_differences = 0
    for group, seeds in [("c", SEEDS3), ("d", SEEDS4)]:
        for rate in RATES if group == "c" else [300]:
            for rule in POLICIES:

                def get(n, mode):
                    return [rows[s, rate, rule, n, mode] for s in seeds]

                rec = {
                    "group": group,
                    "rate": rate,
                    "rule": rule,
                    "cells": {},
                    "flips": {},
                    "control": {},
                    "switch": {},
                }
                for mode in NAMES:
                    a, b = get(12, mode), get(16, mode)
                    rec["cells"][mode] = {
                        "12": describe(a),
                        "16": describe(b),
                        "m15": diff(a, b, "by15"),
                        "m30": diff(a, b),
                    }
                for n in (12, 16):
                    c, a, b = [get(n, m) for m in NAMES]
                    ctl = {
                        "done": sum(x["by30"] != y["by30"] for x, y in zip(c, a)),
                        "time": sum(x["done"] != y["done"] for x, y in zip(c, a)),
                    }
                    all_differences += ctl["time"]
                    rec["control"][str(n)] = ctl
                    rec["switch"][str(n)] = {
                        "m15": diff(a, b, "by15"),
                        "m30": diff(a, b),
                        "moves": sum(x["relocations"] for x in b),
                    }
                for name, key in [("m15", "by15"), ("m30", "by30")]:
                    x, y = [
                        [b[key] - a[key] for a, b in zip(get(12, m), get(16, m))]
                        for m in ["unused", "assigned"]
                    ]
                    rec["flips"][name] = dict(
                        up=sum(a < 0 < b for a, b in zip(x, y)),
                        down=sum(b < 0 < a for a, b in zip(x, y)),
                        ties=sum(a == 0 or b == 0 for a, b in zip(x, y)),
                        same_sign=sum(a * b > 0 for a, b in zip(x, y)),
                        mean_sign_change=sum(x) * sum(y) < 0,
                    )
                units.append(rec)
    return dict(
        hash=digest(D / "waiting.csv"),
        n=len(rows),
        streams=len(set(r["task_hash"] for r in rows.values())),
        jobs=sum(r["offered"] for r in rows.values()),
        controls_different=all_differences,
        blocks=units,
    )


def report(stats):
    print(
        stats["n"],
        stats["jobs"],
        stats["streams"],
        "controls differing",
        stats["controls_different"],
    )
    for u in stats["blocks"]:
        print(
            u["group"],
            u["rate"],
            u["rule"],
            "unused, assigned, full clears, additional 12 & 16, paired flips",
        )
        for m in ["unused", "assigned"]:
            x = u["cells"][m]
            print(
                m,
                *(round(x[n]["by30"] / 32, 2) for n in ["12", "16"]),
                *(x[n]["cleared"] for n in ["12", "16"]),
                x["m15"]["mean"],
                x["m30"]["mean"],
                "cycles",
                x["12"]["cycle_runs"],
                x["16"]["cycle_runs"],
            )
        if u["rate"] == 300 and u["rule"] == "traffic":
            print(u["switch"]["12"], u["switch"]["16"], u["flips"])


if __name__ == "__main__":
    stats = analyze(read("waiting.csv", more))
    (D / "second.json").write_text(json.dumps(stats, separators=(",", ":")) + "\n")
    report(stats)
