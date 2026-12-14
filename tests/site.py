"""Optional end-to-end tests. Uses a fresh browser, no site login or telemetry."""

from pathlib import Path
from tempfile import TemporaryDirectory
import argparse
import re
import csv
import io
from playwright.sync_api import sync_playwright

BASE = Path(__file__).resolve().parents[1]


def check(browser, url, lang, w, screens):
    ctx = browser.new_context(viewport=dict(width=w, height=940), locale="en-US")
    p = ctx.new_page()
    trouble = []
    network = []
    p.on("pageerror", lambda e: trouble.append(str(e)))
    p.on(
        "request",
        lambda req: (
            network.append(req.url.split("#")[0])
            if not req.url.startswith("data:")
            else None
        ),
    )
    p.goto(url + "#" + lang, wait_until="load")

    def fit():
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), (
            lang,
            w,
            p.evaluate("document.documentElement.scrollWidth"),
        )
        assert not trouble, trouble

    def click(sel):
        p.locator(sel).click()

    def body(sel):
        return p.locator(sel).inner_text()

    def download(sel):
        with p.expect_download() as d:
            click(sel)
        return d.value.path().read_text()

    fit()
    assert p.locator("html").get_attribute("lang").startswith(lang)
    assert p.locator("#hour").get_attribute("href") == (
        "hour/zh/index.html" if lang == "zh" else "hour/index.html"
    )
    assert p.locator("#fleet").get_attribute("href") == "fleet/index.html#" + lang
    assert p.locator("#deadline").get_attribute("href") == "deadline/index.html#" + lang
    assert len(p.locator("select#seed option").all()) == 100
    assert (
        "27.7%" in body("#stats")
        and "1,772" in body("#stats")
        and "1.5%" in body("#stats")
    )
    assert p.locator("#trace .lane").count() == 6
    if screens:
        screens.mkdir(exist_ok=True, parents=True)
        p.screenshot(path=screens / f"{lang}{w}.png", full_page=True)
    click("#price summary")
    p.fill("#cost", "600")
    assert "99.60" in body("#value")
    click("#more summary")
    assert "6.54" in body("#table")
    fit()
    p.select_option("#task", "1")
    p.select_option("#seed", "87")
    p.select_option("#gap", "30")
    p.select_option("#poolA", "12")
    p.select_option("#pad", "2")
    assert "0.0%" in body("#stats")
    p.locator("#lanes").focus()
    p.keyboard.press("End")
    assert "12" == body("#laneValue") and p.locator("#trace .lane").count() == 12
    fit()
    click("#defaults")
    assert "27.7%" in body("#stats") and not p.input_value("#cost")
    click("[data-mode=burst]")
    assert "57.1%" in body("#stats") and "28.6%" in body("#stats")
    click("#even")
    assert body("#stats").count("0.0%") == 2
    click("#compressed")
    assert "57.1%" in body("#stats")
    click("[data-mode=own]")
    fit()
    assert p.locator("#empty").is_visible()
    sample = download("#sample")
    click("#loadsample")
    assert "57.1%" in body("#stats") and sample.strip() == p.input_value("#raw").strip()
    p.fill("#raw", "arrival_s,service_s\n10,9\n11,9\n11,2")
    assert p.locator("#full").is_hidden()
    click("#apply")
    assert "66.7%" in body("#stats")
    click("#language")
    assert not p.locator("html").get_attribute("lang").startswith(lang)
    assert "66.7%" in body("#stats")
    click("#language")
    fit()
    p.fill("#cost", "123456.4")
    with TemporaryDirectory() as tmp:
        f = Path(tmp) / "local-sentinel.csv"
        f.write_text("arrival_s,service_s\n42200,5.001\n42200,4")
        p.set_input_files("#file", str(f))
        p.locator("#stats").filter(has_text=re.compile("50.0%")).wait_for()
    p.fill("#cost", "123456.4")
    result = download("#csv")
    assert all(
        x not in result for x in ["local-sentinel", "42200", "123456", "arrival_s"]
    )
    data = list(csv.DictReader(io.StringIO(result)))
    assert (
        len(data) == 2
        and data[0]["over"] == "1"
        and data[1]["over"] == "0"
        and data[0]["p95_s"] == "5.0010"
    )
    click("#wipe")
    assert (
        p.input_value("#raw") == ""
        and p.input_value("#cost") == ""
        and not p.locator("#stats").inner_text()
    )
    for invalid in [
        "arrival_s,service_s\n=2,1",
        "<img src=x onerror=alert(1)>,x\n0,2",
        "x,y\n0,1",
    ]:
        p.fill("#raw", invalid)
        click("#apply")
        assert p.locator("#full").is_hidden() and body("#validation")
        fit()
    if w == 1180:
        p.set_input_files(
            "#file",
            dict(
                name="test.csv",
                mimeType="text/csv",
                buffer=b"arrival_s,service_s\n" + b"1,86400\n" * 50000,
            ),
        )
        p.locator("#validation").filter(
            has_text=re.compile("exact range|精确计算")
        ).wait_for()
        assert p.locator("#full").is_hidden()
        p.set_input_files(
            "#file",
            dict(
                name="test.csv",
                mimeType="text/csv",
                buffer=b"arrival_s,service_s\n" + b"1,0.1\n" * 50000,
            ),
        )
        p.locator("#stats").filter(has_text=re.compile("50,000")).wait_for()
        fit()
    click("[data-mode=tape]")
    click("[data-mode=own]")
    assert p.locator("#empty").is_visible() and not p.input_value("#raw")
    assert network == [url], network
    fit()
    ctx.close()
    print("OK", lang, w, flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", default=(BASE / "index.html").as_uri())
    parser.add_argument("--channel", default="chrome")
    parser.add_argument("--screens", type=Path)
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel)
        try:
            for width in [1380, 1180, 835, 780, 570, 390, 320]:
                for language in ["zh", "en"]:
                    check(browser, args.url, language, width, args.screens)
        finally:
            browser.close()
