"""Render 1200 x 630 previews and verify the offline 1200 x 1440 case images."""

# SPDX-License-Identifier: Apache-2.0
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
import argparse
import base64
import io
import zxingcpp

ROOT = Path(__file__).resolve().parents[1]
URL = "https://tryu-ai.github.io/robot-queue-replay/hour/"


def render(channel, out):
    if out:
        out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch(**({"channel": channel} if channel else {}))
        p = b.new_page(reduced_motion="reduce")
        p.context.set_offline(True)
        for language, prefix, name in [
            ("en", "", "cover.png"),
            ("zh", "zh/", "cover-zh.png"),
        ]:
            p.goto((ROOT / prefix / "index.html").as_uri())
            assert p.locator("#cases tr").count() == 9
            assert [
                p.locator("#n").text_content(),
                p.locator("#chosen").text_content(),
            ] == ["0", "00:13:39.170 → 01:13:39.170"]
            for portrait in (True, False):
                buf = base64.b64decode(
                    p.evaluate(
                        "t=>drawCard(t).toDataURL('image/png').split(',')[1]", portrait
                    ),
                    validate=True,
                )
                img = Image.open(io.BytesIO(buf))
                assert img.size == (1200, 1440 if portrait else 630)
                assert not img.getexif()
                if portrait:
                    for w in (1200, 600, 360):
                        qr = zxingcpp.read_barcode(img.resize((w, w * 6 // 5)))
                        assert qr and qr.text == URL + prefix
                    if out:
                        (out / (language + ".png")).write_bytes(buf)
                else:
                    (ROOT / name).write_bytes(buf)
            print(language, "QR matches at 1200, 600 and 360 pixels")
        b.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--channel")
    parser.add_argument("--portraits", type=Path)
    args = parser.parse_args()
    render(args.channel, args.portraits)
