"""Build a single offline bilingual audit, including only relative numeric durations."""

from pathlib import Path
import csv
import json
from datetime import datetime

BASE = Path(__file__).resolve().parents[1]
UI = BASE / "ui"


def build():
    with (BASE / "data" / "kits.csv").open() as f:
        raw = list(csv.DictReader(f))
    shifts = sorted(
        {x["shift"] for x in raw}, key=lambda k: (k[:10], k.endswith("evening"))
    )
    rows = []
    for r in sorted(raw, key=lambda row: (shifts.index(row["shift"]), int(row["row"]))):
        a, s, h, e, b = map(
            int,
            (
                r["allow_ms"],
                r["start_ms"],
                r["station_ms"],
                r["finish_ms"],
                r["failure_step"],
            ),
        )
        assert 0 <= s <= h <= e and a > 0 and 0 <= b <= 4
        rows.append(
            [shifts.index(r["shift"]) + 1, a, s, e, int(not b), h, int(b in [0, 4])]
        )
    assert len(rows) == 1038 and len(shifts) == 9
    labels = [
        datetime.strptime(item[:10], "%Y_%m_%d").strftime("%m/%d")
        + (" AM" if item.endswith("morning") else " PM")
        for item in shifts
    ]
    # Use the source's morning/evening labels even when a shift crosses midnight.
    labels = [i.replace(" AM", " m").replace(" PM", " e") for i in labels]
    data = json.dumps({"labels": labels, "rows": rows}, separators=(",", ":"))
    page = (UI / "page.html").read_text()
    for key, value in {
        "__CSS__": (UI / "style.css").read_text(),
        "__DATA__": data,
        "__METRICS__": (UI / "metrics.js").read_text(),
        "__APP__": (UI / "text.js").read_text() + "\n" + (UI / "app.js").read_text(),
    }.items():
        if (
            any(x in value.lower() for x in ["</script", "</style"])
            or page.count(key) != 1
        ):
            raise ValueError(key)
        page = page.replace(key, value)
    return page


if __name__ == "__main__":
    (BASE / "index.html").write_text(build())
