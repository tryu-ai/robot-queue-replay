"""Optional. Capture the sample board on Chromium at social card size.

Uses the Playwright package and its Chromium browser, or BROWSER_CHANNEL=chrome.
The files in the repository are ready to use without either dependency.
"""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parent
STYLE = """
body {margin:0;padding:40px 56px 30px;background:#f6f6ef;color:#102f38;
  font-family: -apple-system,BlinkMacSystemFont,"Helvetica Neue","PingFang SC","Microsoft YaHei",sans-serif}
header,footer{display:flex;align-items:center;justify-content:space-between}
header{font-size:24px;font-weight:700;border-bottom:1.5px solid #102f38;padding-bottom:12px}
header span{display:flex;align-items:center;gap:11px}
svg{fill:currentColor}
em{width:46px;height:15px;background:repeating-linear-gradient(115deg,#d86b18 0 5px,transparent 5px 9px)}
h1{font-weight:760;letter-spacing:-.046em;font-size:54px;line-height:1.05;margin:31px 0 14px}
.zh h1{font-size:56px;line-height:1.08}
p{font-size:27px;font-weight:550;margin:0 0 30px;color:#25485c}
main{display:grid;grid-template-columns:1fr 1fr;gap:26px}
article{padding:18px 22px 16px;border:2px solid #25485c;border-radius:6px;background:#dee8e9}
section{display:grid;grid-template-columns:repeat(5,1fr);column-gap:3px;row-gap:3px}
section svg{width:100%}
h2{display:flex;align-items:center;justify-content:space-between;margin:0 0 9px;font-size:24px;letter-spacing:-.022em;border-bottom:1px solid #9eb6bd;padding-bottom:11px}
b{font:700 25px Menlo,Consolas,monospace}
footer{margin-top:25px;font-size:19px;font-weight:550;color:#385561}
"""


def one(browser, zh):
    p = browser.new_page(viewport={"width": 1200, "height": 630}, device_scale_factor=1)
    p.goto((BASE / ("zh" if zh else "") / "index.html").as_uri())
    p.context.set_offline(True)

    def label(e, c):
        return c if zh else e

    a = p.locator("#board svg").evaluate_all("els=>els.map(e=>e.outerHTML).join('')")
    p.locator("#other").click()
    b = p.locator("#board svg").evaluate_all("els=>els.map(e=>e.outerHTML).join('')")
    mark = p.locator(".brand").inner_html()
    card = f"""<!doctype html><meta charset="utf-8"><style>{STYLE}</style>
    <body class="{"zh" if zh else "en"}">
    <header><span>{mark}</span><span><em></em>{label("Two invented layouts", "两种模拟摆法")}</span></header>
    <h1>{label("219 parts in place. How many clean carts?", "219 件放对了，几车全程顺利？")}</h1>
    <p>{label("Keep all three misses fixed. Move 18 orange tags.", "三个红叉留在原地，只换 18 个橙签的位置。")}</p>
    <main>
    <article><h2>{label("Spread the flags", "分开放")}<b>0 / 15</b></h2><section>{a}</section></article>
    <article><h2>{label("Group the flags", "尽量集中")}<b>8 / 15</b></h2><section>{b}</section></article>
    </main>
    <footer><span>{label("A puzzle inspired by the Atlas factory trial", "取材于 Atlas 工厂试验公布的汇总数字")}</span>
    <span>tryu-ai.github.io/robot-queue-replay/carts/{label("", "zh/")}</span></footer>"""
    p.goto("about:blank")
    p.set_content(card)
    print(
        p.evaluate(
            "['header','h1','article','footer'].map(s=>[s,document.querySelector(s).offsetWidth,document.querySelector(s).getBoundingClientRect().bottom])"
        )
    )
    assert p.locator("section svg").count() == 30
    assert p.evaluate(
        "document.body.scrollWidth<=1200 && document.querySelector('footer').getBoundingClientRect().bottom<626"
    )
    p.screenshot(path=BASE / ("cover-zh.png" if zh else "cover.png"))
    p.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        opts = {}
        if os.getenv("BROWSER_CHANNEL"):
            opts["channel"] = os.environ["BROWSER_CHANNEL"]
        b = pw.chromium.launch(**opts)
        for zh in (False, True):
            one(b, zh)
        b.close()
