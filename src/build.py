"""Inline only the checked public inputs and local application sources."""

from pathlib import Path
from hashlib import sha256
import json

BASE = Path(__file__).resolve().parents[1]
UI = BASE / "ui"


def build():
    template = (UI / "home.template").read_text()
    data = json.loads((BASE / "data/tapes.json").read_text())
    changes = {
        "__TAPES__": json.dumps(
            data, ensure_ascii=False, separators=(",", ":")
        ).replace("<", "\\u003c"),
        "__ENGINE__": (UI / "engine.js").read_text(),
        "__APP__": (UI / "app.js").read_text(),
        "__CSS__": (UI / "style.css").read_text(),
    }
    for key, body in changes.items():
        if (
            template.count(key) != 1
            or "</script" in body.lower()
            or "</style" in body.lower()
        ):
            raise ValueError(key)
        template = template.replace(key, body)
    return template


if __name__ == "__main__":
    page = build()
    (BASE / "index.html").write_text(page)
    print(len(page.encode()), sha256(page.encode()).hexdigest())
