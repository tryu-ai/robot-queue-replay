"""Render a 1200 × 630 chart for previewing the primary comparison. Requires Playwright."""

from pathlib import Path
import json
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]


def render():
    all_results = json.loads((ROOT / "data/results.json").read_text())
    a, b = all_results["core"]["primary"]
    rows = ""
    for i, x in enumerate([a, b]):
        v = x["over_pct"][1]
        label = ["1 helper", "2 helpers"][i]
        color = ["#ffb386", "#aff5c8"][i]
        rows += f'<div class="bar" style="color:{color}"><div>{label}</div><div class="track"><div style="width:{v / 30 * 100}%;background:{color}"></div></div><b>{v:.1f}%</b></div>'
    s = (
        """<!doctype html><html lang="en"><meta charset="utf-8"><style>
    *{box-sizing:border-box}
    body{font-family:system-ui,sans-serif;background:#103a3e;color:#f6fcf4;margin:0;padding:52px 70px;overflow:hidden}
    .row,.bar{display:flex;align-items:center;justify-content:space-between}
    .row{font-weight:630;font-size:23px;color:#c2ead9}
    .row span:first-child{letter-spacing:-.6px}
    .row i{font:550 20px ui-monospace,monospace;letter-spacing:.3px}
    h1{font-size:79px;line-height:1.08;letter-spacing:-4px;margin:42px 0 20px}
    h2{font-size:31px;font-weight:460;line-height:1.25;letter-spacing:-.5px;margin:0 0 32px;color:#d8eddf}
    .bar{font-weight:600;font-size:29px;line-height:1.35;height:84px}
    .bar>div:first-child{min-width:166px}
    .bar b{width:159px;font-size:47px;text-align:right;letter-spacing:-1.9px}
    .track{flex:1;height:36px;background:#295254;border-radius:6px;overflow:hidden}.track div{height:100%;border-radius:5px}
    footer{margin-top:32px;border-top:1px solid #557673;padding-top:21px;font-size:21px;color:#d0e6df}
    </style><body>
    <div class="row"><span>Robot Queue Replay</span><i>6,408 real segments · simulated lanes</i></div>
    <h1>One operator, six robots?</h1>
    <h2>Share of requests waiting more than five seconds</h2>
    """
        + rows
        + """<footer>Median of 100 shuffled replays · No added handoff time · BodenAI / RW-RL · CC BY 4.0</footer></body></html>"""
    )
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel="chrome")
        p = b.new_page(viewport=dict(width=1200, height=630))
        p.set_content(s)
        assert p.locator("footer").bounding_box()["y"] < 570
        p.screenshot(path=ROOT / "preview.png")
        b.close()


if __name__ == "__main__":
    render()
