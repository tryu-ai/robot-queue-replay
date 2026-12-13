"""Optional offline and HTTPS interaction checks in a new browser context."""

from pathlib import Path
import argparse
import csv
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent


def check(browser, url, w, lang):
    ctx = browser.new_context(
        viewport=dict(width=w, height=950), locale="en-US", reduced_motion="reduce"
    )
    p = ctx.new_page()
    errors, requests = [], []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on(
        "request",
        lambda r: (
            requests.append(r.url.split("#")[0])
            if not r.url.startswith(("data:", "blob:", "file:"))
            else None
        ),
    )
    p.goto(url + "#" + lang, wait_until="load")
    p.set_default_timeout(5000)
    click = p.click
    field = p.input_value
    show = p.inner_text
    select = p.select_option

    def download(sel):
        with p.expect_download() as d:
            click(sel)
        return d.value.path().read_text()

    def ready():
        p.locator('#sim[data-status="ready"]').wait_for()
        assert not errors, errors
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1"), (
            lang,
            w,
        )

    def finish(a, b, n):
        ready()
        click('[data-t="1800"]')
        assert show("#clock") == "30:00"
        done = [int(show("#done" + str(i))) for i in [0, 1]]
        assert done == [a, b], (done, a, b)
        for i in [0, 1]:
            assert (
                int(show("#arr" + str(i)))
                == n
                == sum(int(show("#" + k + str(i))) for k in ["active", "done", "wait"])
            )

    ready()
    assert p.locator("html").get_attribute("lang").startswith(lang)
    assert show("#clock") == "05:00"
    assert show("#lift") == "−3.63" and "61" in show("#wins")
    assert show("#wValue") == "0 → 19"
    assert show("#cash strong") == "12.50"
    assert p.locator("#sheet").get_attribute("href") == "review.html#" + lang
    assert p.locator("#home").get_attribute("href") == "../index.html#" + lang
    assert (
        p.locator("#sequence").get_attribute("href")
        == "../deadline/sequence/index.html#" + lang
    )
    click("#play")
    p.wait_for_selector('#clock:not(:text("05:00"))')
    click("#play")
    finish(72, 71, 91)
    select("#variant", "baseline")
    finish(4, 9, 91)
    click("[data-scene=rule]")
    finish(4, 72, 91)
    click("[data-scene=park]")
    finish(61, 68, 68)
    select("#variant", "16")
    finish(57, 68, 68)
    click('[data-t="0"]')
    assert show("#clock") == "00:00"
    click("[data-scene=size]")
    ready()
    select("#minute", "15")
    assert show("#lift") == "−0.14"
    select("#minute", "30")
    select("#policy", "baseline")
    assert show("#lift") == "−12.48"
    select("#group", "1")
    assert show("#lift") == "−9.59"
    select("#group", "2")
    assert show("#lift") == "−15.38"
    select("#base", "3")
    assert field("#choice") == "2" and show("#lift") == "+15.38"
    select("#base", "2")
    select("#group", "both")
    sample = download("#sample")
    parsed = list(csv.reader(sample.splitlines()))
    assert len(parsed) == 65 and parsed[1] == ["91", "4", "9"]
    click("#take")
    assert field("#input") == sample
    assert "—" in show("#requirements")
    select("#wGroup", "4")
    assert show("#wValue") == "0 → 23"
    select("#wCount", "16")
    assert show("#wValue") == "0 → 19"
    select("#wRate", "200")
    assert p.is_disabled("#wGroup") and field("#wGroup") == "3"
    select("#wRate", "300")
    select("#wCount", "12")
    sample = download("#sample2")
    assert len(sample.splitlines()) == 33
    click("#clear")
    assert field("#cost") == field("#input") == "" and p.is_disabled("#note")
    click("#take2")
    assert (
        field("#input") == sample
        and field("#busy") == "85"
        and not p.is_disabled("#note")
    )
    click("#clear")
    click("#fiction")
    assert field("#input") == download("#downloadExample")
    assert show("#cash strong") == "12.50"
    assert p.locator("#requirements tbody tr").first.locator(
        "td"
    ).all_text_contents() == ["2", "2", "0", "1", "0", "1"]
    assert p.locator("#requirements tbody tr").last.locator(
        "td"
    ).all_text_contents() == ["3", "1", "0", "0", "1", "0"]
    note = download("#note")
    assert all(x in note for x in ["382", "393", "400", "12.50", "85%"])
    assert "98,98" not in note
    p.fill("#input", "offered,reference,alternative\n10,9,=7+3")
    assert p.is_visible("#bad") and p.is_disabled("#note") and p.is_disabled("#print")
    p.set_input_files(
        "#file",
        dict(
            name="confidential-test-name.csv",
            mimeType="text/csv",
            buffer=b"offered,reference,alternative\r\n11,9,10\r\n11,11,11\r\n",
        ),
    )
    p.fill("#unit", "49.99")
    assert show("#cash strong") == "10.00"
    note = download("#note")
    assert "confidential" not in note and "11,9,10" not in note and "10.00" in note
    p.fill("#busy", "101")
    assert p.is_visible("#bad") and p.is_disabled("#note")
    click("#lang-" + ("en" if lang == "zh" else "zh"))
    assert field("#unit") == "49.99"
    click("#clear")
    assert "49.99" not in show("#local")
    ready()
    assert requests == ([url] if url.startswith("http") else []), requests
    ctx.close()
    print(w, lang, "OK", len(requests), "requests", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--channel", default=None)
    ap.add_argument("--url", default=(ROOT / "index.html").as_uri())
    args = ap.parse_args()
    with sync_playwright() as pw:
        b = pw.chromium.launch(channel=args.channel)
        for dim in [390, 1280, 320, 360, 570, 780, 1024]:
            for lang in ["zh", "en"]:
                check(b, args.url, dim, lang)
        b.close()
