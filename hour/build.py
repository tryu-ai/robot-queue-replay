#!/usr/bin/env python3
# SPDX-License-Identifier: Apache-2.0
"""Offline build. Only public relative times, outcomes, source code and QR bits."""

from pathlib import Path
from hashlib import sha256
import argparse
import csv
import json
import re

ROOT = Path(__file__).resolve().parent
SITE = "https://tryu-ai.github.io/robot-queue-replay/hour/"
REPO = "https://github.com/tryu-ai/robot-queue-replay"


def text(f):
    return (ROOT / f).read_text(encoding="utf-8")


def encode(v):
    return json.dumps(v, ensure_ascii=False, separators=(",", ":")).replace(
        "<", "\\u003c"
    )


def build(lang):
    zh = lang == "zh"
    rows = {}
    with (ROOT / "data/requests.csv").open(newline="") as f:
        for v in csv.DictReader(f):
            label = v["shift"]
            if not re.fullmatch(r"2026_07_(?:2[789]|3[01])_(?:morning|evening)", label):
                raise ValueError("Unexpected shift")
            rows.setdefault(label, []).append(
                [int(v[k]) for k in ["release_ms", "finish_ms", "ok"]]
            )
    if len(rows) != 9 or sum(map(len, rows.values())) != 1038:
        raise ValueError("Incomplete inputs")
    code = json.loads(text("codes.json"))[lang]
    if not 29 <= len(code) <= 65 or not all(
        re.fullmatch("[01]{" + str(len(code)) + "}", v) for v in code
    ):
        raise ValueError("QR code")
    source = re.sub(
        r"\[\[([^|\]]+)\|([^\]]+)\]\]", lambda m: m[1 if zh else 2], text("page.html")
    )
    if "[[" in source or "]]" in source:
        raise ValueError("Untranslated fragment")
    fields = dict(
        language="zh-Hans" if zh else "en",
        short=lang,
        other="../" if zh else "./zh/",
        otherlang="en" if zh else "zh-Hans",
        title="漏掉的一小时 · 机器人班次复核"
        if zh
        else "The Missing Hour · Robot Queue Replay",
        desc=(
            "每分钟查过去或未来 60 分钟的结单数，会不会漏掉一个零成功窗口？拖动 5.64 秒的起点范围，再用自己的数据离线复算。"
            if zh
            else "Can minute checks miss an entire hour with zero successful closes? Inspect a lab record and replay one shift from an anonymous CSV offline."
        ),
        base=SITE,
        url=SITE + ("zh/" if zh else ""),
        repo=REPO,
        cover="cover-zh.png" if zh else "cover.png",
        rates="".join(
            f'<option value="{i}"' + (" selected" if i == 12 else "") + f">{i}</option>"
            for i in range(1, 31)
        ),
        style=text("style.css"),
        meter=text("meter.js"),
        data=encode(rows),
        app=text("app.js")
        + "\nconst BARCODE="
        + encode(code)
        + ";\n"
        + text("card.js"),
    )
    field = r"@@([a-z]+)@@"
    if set(fields) != set(re.findall(field, source)):
        raise ValueError("Unresolved fields")
    if any("</script" in value.lower() for value in fields.values()):
        raise ValueError("Unexpected tag")
    return re.sub(field, lambda m: fields[m[1]], source).encode()


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--check", action="store_true")
    options = cli.parse_args()
    for lang, name in [("en", "index.html"), ("zh", "zh/index.html")]:
        buf = build(lang)
        dest = ROOT / name
        if options.check:
            if buf != dest.read_bytes():
                raise SystemExit("Stale " + name)
        else:
            dest.parent.mkdir(exist_ok=True, parents=True)
            dest.write_bytes(buf)
        print(sha256(buf).hexdigest(), name)
