"""Render the two single-file editions using only the Python standard library."""

import base64
from hashlib import sha256
from pathlib import Path
import re

BASE = Path(__file__).resolve().parent
LINKS = {
    "source": "https://bostondynamics.com/blog/actions-and-agents-for-long-horizon-work",
    "image": "https://bostondynamics.com/wp-content/uploads/2026/12/image-49ca0ea6-1024x681.png",
    "boden": "https://huggingface.co/datasets/BodenAI/RW-RL-HIL-Dataset/blob/9290f5a96dc91ea58256e81d9ce2dd9621890b51/README.md",
}


def read(path):
    return (BASE / path).read_text(encoding="utf-8")


def page(zh):
    def use(pair):
        return pair.group(2 if zh else 1)

    def expand(s, k, v):
        assert s.count("%%" + k + "%%") == 1, k
        return s.replace("%%" + k + "%%", v)

    template = re.sub(r"\[\[([^|\]]*)\|([^|\]]*)\]\]", use, read("page.template"))
    assert "[[" not in template and "]]" not in template
    for k, v in LINKS.items():
        template = expand(template, k, v)
    style = read("main.css")
    template = expand(template, "style", style)
    template = expand(
        template,
        "stylehash",
        base64.b64encode(sha256(style.encode()).digest()).decode(),
    )
    script = "\n".join(read(f) for f in ["manifest.js", "bench.js", "page.js"])
    assert "</script" not in script.lower()
    stamp = base64.b64encode(sha256(script.encode()).digest()).decode()
    return expand(expand(template, "hash", stamp), "script", script)


if __name__ == "__main__":
    for zh in (False, True):
        folder = BASE / "zh" if zh else BASE
        folder.mkdir(exist_ok=True)
        data = page(zh).encode()
        (folder / "index.html").write_bytes(data)
        print("zh" if zh else "en", len(data), sha256(data).hexdigest()[:16])
