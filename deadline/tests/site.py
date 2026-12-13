"""Use a local Chrome or Chromium browser to exercise the static page in both languages."""

from pathlib import Path
import argparse
import csv
import io
from playwright.sync_api import sync_playwright, expect

HERE = Path(__file__).resolve().parents[1]


def run(url, channel, office):
    if office:
        office.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch(
            headless=True, **({"channel": channel} if channel else {})
        )
        for w in [320, 360, 390, 650, 780, 960, 1360]:
            for lang in ["en", "zh"]:
                errors = []
                requests = []
                ctx = b.new_context(
                    viewport=dict(width=w, height=940),
                    locale="es-ES",
                    service_workers="block",
                )

                def safe(route):
                    target = route.request.url
                    if target.startswith(("http://", "https://")):
                        requests.append(target)
                        if target.split("#")[0] != url.split("#")[0]:
                            return route.abort()
                    route.continue_()

                ctx.route("**/*", safe)
                tab = ctx.new_page()
                tab.on("pageerror", lambda e: errors.append(str(e)))
                tab.set_default_timeout(3200)
                tab.goto(url + "#" + lang)

                def text(key):
                    return tab.locator("#" + key).inner_text()

                def click(key):
                    tab.locator("#" + key).click()

                def fit():
                    assert (
                        tab.evaluate("document.documentElement.scrollWidth-innerWidth")
                        <= 1
                    ), (w, lang)
                    assert not errors, errors

                def value(key, x):
                    tab.locator("#" + key).select_option(str(x))

                def file(raw):
                    tab.locator("#csv").set_input_files(
                        dict(name="job.csv", mimeType="text/csv", buffer=raw)
                    )

                def download(key):
                    with tab.expect_download() as info:
                        click(key)
                    return info.value.path().read_bytes()

                def shot(k):
                    if office and w in (320, 390, 1360):
                        tab.screenshot(
                            path=office / (k + str(w) + lang + ".png"), full_page=True
                        )

                assert "144" in text("pair") and "190" in text("pair")
                assert (
                    tab.locator("#sequence").get_attribute("href")
                    == "sequence/index.html#" + lang
                )
                assert "99.2%" in text("total") and "80.9%" in text("total")
                assert "82.95%" in text("doesIt")
                assert tab.locator("html").get_attribute("lang").startswith(lang)
                assert len(tab.locator("#tbody tr").all()) == 10
                for link in ["#home", "#back", 'a[href="#notes"]']:
                    assert tab.locator(link).get_attribute("target") is None
                assert (
                    tab.locator('nav a[href^="https://github.com/"]').get_attribute(
                        "target"
                    )
                    == "_blank"
                )
                if w >= 780:
                    tab.locator('a[href="#notes"]').click()
                    assert tab.url.endswith("#" + lang)
                    assert tab.evaluate("window.scrollY>0")
                tab.evaluate("window.scrollTo(0,0)")
                fit()
                shot("lab")
                value("shift", 8)
                assert "103/115" in text("compare") and "107/115" in text("compare")
                assert ("结论改变" if lang == "zh" else "decision changes") in text(
                    "compare"
                )
                value("end", "handoff")
                assert "93.0%" in text("total")
                value("grace", 60)
                click("lang")
                assert tab.locator("#shift").input_value() == "8"
                click("lang")
                click("reset")
                for n in [0, 100, 50]:
                    tab.locator("#cut").fill(str(n))
                    assert {0: "80.92%", 100: "85.36%", 50: "82.95%"}[n] in text(
                        "doesIt"
                    )
                for k in range(4):
                    click("example")
                    fit()
                click("next")
                fit()
                result = list(csv.DictReader(io.StringIO(download("export").decode())))
                assert (
                    int(result[0]["already_late_at_start"]) == 144
                    and result[0]["source"] == "demo"
                )
                assert len(result) == 10
                click("file")
                assert tab.locator("#sequence").is_hidden()
                expect(tab.locator("#results")).to_be_hidden()
                fit()
                raw = download("sample")
                file(raw)
                expect(tab.locator("#results")).to_be_visible()
                assert "6" in text("status") and "1" in text("pair")
                fit()
                shot("csv")
                value("end", "handoff")
                click("lang")
                click("lang")
                assert tab.locator("#end").input_value() == "handoff"
                result = list(csv.DictReader(io.StringIO(download("export").decode())))
                assert (
                    result[0]["source"] == "local"
                    and result[0]["endpoint"] == "handoff"
                )
                assert len(result) == 3 and result[0]["count"] == "6"
                file(b"group,budget_s,start_s,end_s,success\n1,0,0,0,1\n1,1,0,2,0\n")
                expect(tab.locator("#end")).to_be_disabled()
                assert "50.0%" in text("total") and "1" in text("legend")
                fit()
                file(b"group,budget_s,start_s,end_s,success\n1,1,1.001,30,0\n")
                expect(tab.locator("#total")).to_contain_text("0.0%")
                assert "100.0%" in text("legend")
                for bad in [
                    b"\xff",
                    b"code,private,fields\n1,1,1",
                    b"group,budget_s,start_s,end_s,success\n1,1,32.123,1,1\n",
                    b"x" * 3000001,
                ]:
                    file(bad)
                    expect(tab.locator("#results")).to_be_hidden()
                    expect(tab.locator("#status")).to_have_class("error")
                    assert "private,fields" not in text("status")
                    fit()
                file(raw)
                expect(tab.locator("#results")).to_be_visible()
                click("forget")
                expect(tab.locator("#results")).to_be_hidden()
                assert tab.evaluate(
                    "own===null&&visible===null&&!document.getElementById('csv').value&&!document.getElementById('tbody').children.length"
                )
                click("lab")
                assert "144" in text("pair") and "190" in text("pair")
                assert (
                    tab.locator("#sequence").get_attribute("href")
                    == "sequence/index.html#" + lang
                )
                tab.emulate_media(media="print")
                assert not tab.locator(".clock").is_visible()
                tab.emulate_media(media="screen")
                assert not errors and len(requests) == int(
                    url.startswith("https://")
                ), (errors, requests)
                assert not tab.evaluate("localStorage.length||sessionStorage.length")
                fit()
                print(w, lang, "OK", len(requests), "network requests", flush=True)
                ctx.close()
        b.close()


if __name__ == "__main__":
    arg = argparse.ArgumentParser(description=__doc__)
    arg.add_argument("--url", default=(HERE / "index.html").as_uri())
    arg.add_argument("--channel")
    arg.add_argument("--screens", type=Path)
    a = arg.parse_args()
    run(a.url, a.channel, a.screens)
