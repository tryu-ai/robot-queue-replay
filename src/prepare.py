"""Build compact, de-identified, frame-based tapes from the pinned public metadata.
Use --fetch explicitly to retrieve only 18 metadata files. No private data required.
"""

from argparse import ArgumentParser
from pathlib import Path
from hashlib import sha256
import json
import urllib.request
import time

ROOT = Path(__file__).resolve().parents[1]
REV = "9290f5a96dc91ea58256e81d9ce2dd9621890b51"
URL = "https://huggingface.co/datasets/BodenAI/RW-RL-HIL-Dataset/resolve/" + REV + "/"
NAMES = [
    ("clean_stains_off_tabletop", "Wipe table", "擦桌面"),
    ("fold_and_stack_scattered_clothes_neatly", "Fold clothes", "叠衣物"),
    ("hang_clothes_on_drying_rack", "Hang clothes", "晾衣物"),
    ("install_spray_nozzle_onto_bottle", "Fit spray head", "装喷头"),
    ("line_trash_can_with_trash_bag", "Line a bin", "套垃圾袋"),
    ("plug_charger_into_power_strip", "Plug in charger", "插充电头"),
    ("pour_water_from_kettle_to_make_tea", "Pour tea", "倒茶"),
    ("replace_tissue_box_and_pull_out_first_tissue", "Replace tissues", "换纸巾"),
    ("scoop_cat_litter_into_trash_can", "Scoop litter", "清理猫砂"),
]


def need(condition, label):
    if not condition:
        raise ValueError(label)


def tape(record):
    total = record["length"]
    need(type(total) is int and total > 0, "bad length")
    values = [total]
    count = 0
    last = -1
    for idx, r in enumerate(record["intervention_ranges"]):
        a, b = r["start_frame"], r["end_frame"]
        need(
            r["segment_index"] == idx
            and type(a) is int
            and type(b) is int
            and 0 <= a <= b < total,
            "bad range",
        )
        need(not idx or a > last + 1, "runs must be maximal and disjoint")
        count += 1 + b - a
        values.extend([a, 1 + b - a])
        last = b
    need(
        record["has_intervention"] == bool(count)
        and record["intervention_segments"] == (len(values) - 1) // 2
        and record["intervention_frames"] == count,
        "run summary differs",
    )
    return values


def prepare(base, fetch):
    checks = {}
    tasks = []
    totals = [0, 0, 0, 0]
    for folder, en, zh in NAMES:
        paths = {}
        for fname in ["info.json", "episodes.jsonl"]:
            sub = folder + "/meta/" + fname
            path = base / sub
            if fetch and not path.exists():
                path.parent.mkdir(parents=True, exist_ok=True)
                for step in range(3):
                    try:
                        with urllib.request.urlopen(URL + sub, timeout=45) as res:
                            blob = res.read(5_000_000)
                        if len(blob) >= 5_000_000:
                            raise ValueError("unexpected file size")
                        path.write_bytes(blob)
                        break
                    except OSError:
                        if step == 2:
                            raise
                        time.sleep(1 + step)
            data = path.read_bytes()
            checks[sub] = sha256(data).hexdigest()
            paths[fname] = data.decode("utf-8")
        info = json.loads(paths["info.json"])
        need(info["fps"] == 15, "fps")
        episodes = []
        for i, line in enumerate(paths["episodes.jsonl"].splitlines()):
            record = json.loads(line)
            need(record["episode_index"] == i, "episode index")
            episodes.append(tape(record))
        frames = sum(t[0] for t in episodes)
        controlled = sum(sum(t[2::2]) for t in episodes)
        requests = sum((len(t) - 1) // 2 for t in episodes)
        need(
            len(episodes) == info["total_episodes"] and info["total_frames"] == frames,
            "metadata mismatch",
        )
        tasks.append(dict(en=en, zh=zh, tapes=episodes))
        totals = [
            a + b for a, b in zip(totals, [len(episodes), frames, controlled, requests])
        ]
    need(totals == [3347, 4440155, 506832, 6408], str(totals))
    need(len(tasks) == 9, "tasks")
    return dict(revision=REV, fps=15, tasks=tasks), checks


if __name__ == "__main__":
    p = ArgumentParser(description=__doc__)
    p.add_argument("directory", type=Path)
    p.add_argument("--fetch", action="store_true")
    args = p.parse_args()
    data, sums = prepare(args.directory, args.fetch)
    out = ROOT / "data"
    checkfile = out / "input-sha256.json"
    if checkfile.exists():
        need(
            sums == json.loads(checkfile.read_text()),
            "public metadata checksums changed",
        )
    checkfile.write_text(json.dumps(sums, indent=2) + "\n")
    (out / "tapes.json").write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n"
    )
    print("9 tasks · 3347 tapes · 6408 runs")
