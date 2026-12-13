"""Render an original 1200 by 630 summary card from the computed counts."""

import json
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parents[1]


def render():
    data = json.loads((HERE / "data" / "timing.json").read_text())["all"]
    n = data["n"]
    finished = data["success"]
    late = data["late"]
    early = data["late_at_start"]
    marks = "".join(
        '<i class="{}"></i>'.format("hot" if k < early else "") for k in range(late)
    )
    html = """<!doctype html><html lang="en"><meta charset=utf-8>
    <style>
    body{font-family:Arial,system-ui,sans-serif;color:#f6fff1;background:#123c40;margin:0;padding:44px 61px;overflow:hidden}
    .line,main{display:flex;justify-content:space-between;align-items:center}
    .line{font-weight:600;font-size:23px;color:#b2eed4}
    h1{font-size:72px;line-height:1.06;letter-spacing:-3.9px;margin:44px 0 9px}
    h2{font-size:29px;color:#cbe4dc;font-weight:400;letter-spacing:-.75px;margin:0}
    main{margin:32px 0 33px;gap:50px}
    .numbers{font-size:118px;font-weight:bold;letter-spacing:-6px;line-height:1;color:#ffa577}
    .numbers span{font-size:61px;color:#f8fff6;letter-spacing:-2px}
    p{font-size:29px;line-height:1.17;letter-spacing:-.8px;margin:9px 0 0;max-width:485px}
    .chart{display:grid;grid-template-columns:repeat(19,20px);gap:6px;padding-top:9px}
    i{display:block;background:#f3de99;width:20px;height:16px;border-radius:4px}i.hot{background:#ffa577}
    footer{font-size:16px;color:#c8ddda;padding-top:16px;border-top:1px solid #618182;letter-spacing:-.2px}
    </style><body><div class="line"><span>Robot Queue Replay</span><span>01 robot　/　09 shifts　/　$n requests</span></div>
    <h1>Late before the first move?</h1>
    <h2>$success% succeeded. Only $on% succeeded on time.</h2>
    <main><div><div class="numbers">$early<span> / $late</span></div>
    <p>of the jobs that succeeded late were overdue before they started.</p></div>
    <div class="chart">$marks</div></main>
    <footer>Lab AMR with generated deadlines · Adapted from Jan-Felix Klein, MoRoOp 1.0.1 · CC BY 4.0 · DOI 10.71775/kth.vx0cq-w7h93</footer></body></html>"""
    for key, s in {
        "$n": f"{n:,}",
        "$success": f"{finished / n * 100:.1f}",
        "$on": f"{(finished - late) / n * 100:.1f}",
        "$early": str(early),
        "$late": str(late),
        "$marks": marks,
    }.items():
        html = html.replace(key, s)
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome", headless=True)
        page = b.new_page(viewport={"width": 1200, "height": 630})
        page.set_content(html)
        assert (
            page.locator("footer").evaluate("(x)=>x.getBoundingClientRect().bottom")
            < 625
        )
        assert (
            page.locator("i").count() == late and page.locator("i.hot").count() == early
        )
        page.screenshot(path=HERE / "preview.png")
        b.close()


if __name__ == "__main__":
    render()
