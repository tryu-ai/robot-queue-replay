"""Build the offline sequence page with the relative, public operation rows."""

import csv
import json
from pathlib import Path

D = Path(__file__).resolve().parent


def example():
    with (D / "operations.csv").open() as fp:
        rows = list(csv.reader(fp))[1:]
    shifts = sorted(
        set(r[0] for r in rows),
        key=lambda label: (label[:10], label.endswith("evening")),
    )
    view = []
    for (
        label,
        j,
        kind,
        k,
        kit,
        success,
        start,
        duration,
        floor,
        due,
        ready,
        lag,
    ) in rows:
        last = int(int(k) == dict(K=4, R=2, C=1)[kind])
        view.append(
            [
                shifts.index(label) + 1,
                *map(
                    int,
                    [j, kit, k, success, start, duration, floor, due, ready, lag, last],
                ),
            ]
        )
    assert sum(r[11] for r in view) == 1382
    assert len(view) == 4815
    return dict(labels=["07/" + s[8:10] + " " + s[11] for s in shifts], rows=view)


def build():
    raw = (D / "template.html").read_text()
    for key, val in {
        "ROWS": json.dumps(example(), separators=(",", ":")),
        "CSS": (D / "style.css").read_text(),
        "COMPUTE": (D / "compute.js").read_text(),
        "APP": (D / "app.js").read_text(),
    }.items():
        assert raw.count("__" + key + "__") == 1
        raw = raw.replace("__" + key + "__", val)
    (D / "index.html").write_text(raw)


if __name__ == "__main__":
    build()
