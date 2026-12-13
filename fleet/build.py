"""Make a local page containing verified, aggregate public simulation data only."""

import hashlib
import base64
import gzip
import json
from run import D, SEEDS, SIZES, RATES, POLICIES, digest
from waiting import NAMES, SEEDS3, SEEDS4, more
from study import read, analyze
from second import analyze as repeat


def verified():
    x = read()
    y = read("waiting.csv", more)
    first = analyze(x)
    second = repeat(y)
    for path, table in [("summary.json", first), ("second.json", second)]:
        assert json.loads((D / path).read_text()) == table
    assert (
        first["n"] == 2688 and second["n"] == 1920 and first["primary_gate"] == "less"
    )
    assert first["streams"] == 256 and second["streams"] == 160
    assert not set(v["task_hash"] for v in x.values()).intersection(
        r["task_hash"] for r in y.values()
    )
    assert not sum(
        v["overlaps"] + v["rejected"] for data in (x, y) for v in data.values()
    )

    def table(sizes, seedset, source):
        cells = {}
        for rate in RATES:
            for rule in POLICIES:
                rows = []
                for seed in seedset:
                    if seed in SEEDS4 and rate != 300:
                        continue
                    batch = [source[seed, rate, rule, n, name] for n, name in sizes]
                    assert len(set(row["task_hash"] for row in batch)) == 1
                    record = [seed, batch[0]["a"][:15]]
                    for row in batch:
                        record.append(
                            [
                                row["cycles"],
                                row["open_cycles"],
                                row["overlaps"],
                                *row["c"],
                            ]
                        )
                    rows.append(record)
                cells[str(rate) + "-" + rule] = rows
        return cells

    a = table([(s, "main") for s in SIZES], SEEDS, x)
    b = table([(n, v) for v in NAMES for n in [12, 16]], SEEDS3 + SEEDS4, y)
    demos = []
    for name, seed, source in [("replay", 101, x), ("siding", 301, y)]:
        book = json.loads((D / (name + ".json")).read_text())
        assert len(book["runs"]) == (8 if seed == 101 else 4)
        assert len(book["arrivals"]) == (91 if seed == 101 else 68)
        for r in book["runs"].values():
            row = source[(seed, 300, r["rule"], r["size"], r["variant"])]
            assert len(r["marks"]) == row["by30"]
            for m in range(30):
                assert sum(t < (m + 1) * 240 for t in r["marks"]) == row["c"][m]
                assert sum(t < (m + 1) * 240 for t in book["arrivals"]) == row["a"][m]
            raw = gzip.decompress(base64.b64decode(r["positions"], validate=True))
            assert (
                len(raw) == 7201 * r["size"] * 4
                and hashlib.sha256(raw).hexdigest() == r["sha256"]
            )
            assert r["queue"][0] == [0, 0] and r["queue"][-1][1] == row["waiting"]
        demos.append(book)
    return {"raw": a, "alt": b, "scenes": demos}


def build():
    payload = verified()
    raw = json.dumps(payload, separators=(",", ":"))
    html = (D / "page.html").read_text()
    cards = ""
    for i in range(2):
        cards += f'''<article class="lane" data-lane="{i}"><div class="lanetop"><b><i>{"AB"[i]}</i><span id="name{i}"></span></b>
        <span class="achieved"><strong id="done{i}"></strong><span data-zh=" 已完成" data-en=" done"></span></span></div>
        <canvas id="canvas{i}" width="920" height="604" role="img" aria-label="Fleet {"AB"[i]}"></canvas>
        <div class="tail"><span><i data-zh="已到达" data-en="Arrived"></i><b id="arr{i}"></b></span>
        <span><i data-zh="待接" data-en="Unassigned"></i><b id="wait{i}"></b></span>
        <span><i data-zh="在做" data-en="Active"></i><b id="active{i}"></b></span></div></article>'''
    files = {
        "__CARDS__": cards,
        "__DATA__": raw,
        "__ENGINE__": (D / "stats.js").read_text(),
        "__SIM__": (D / "map.js").read_text(),
        "__APP__": (D / "app.js").read_text(),
        "__CSS__": (D / "style.css").read_text(),
        "__MIT__": (D / "LICENSE-botsim").read_text(),
    }
    for key, txt in files.items():
        assert (
            html.count(key) == 1
            and "</script" not in txt.lower()
            and "</style" not in txt.lower()
        )
        html = html.replace(key, txt)
    (D / "index.html").write_text(html)
    print("Built", len(html.encode()), "bytes", digest(D / "index.html"))


if __name__ == "__main__":
    build()
